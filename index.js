const admin = require("firebase-admin");
const fs = require("fs");
const path = require("path");

admin.initializeApp({
  credential: admin.credential.cert(require("./serviceAccountKey.json")),
});

const db = admin.firestore();

function saveResultsToCSVWithReport(results, filePath = "output/results.csv") {
  
  // Ensure folder exists
  const folder = path.dirname(filePath);
  if (!fs.existsSync(folder)) {
    fs.mkdirSync(folder);
  }

  // CSV Header
  const headers = [
    "queueId",
    "tokenID",
    "profile_name",
    "deliverableID",
    "participantproductid",
    "status"
  ];

  const rows = [headers.join(",")];

  // Build data rows
  results.forEach((item) => {
    const row = [
      item.queueId || "",
      item.tokenID || "",
      item.profile_name ? `"${item.profile_name.replace(/"/g, '""')}"` : "",
      item.deliverableID || "",
      item.participantproductid || "",
      item.status || ""
    ];
    rows.push(row.join(","));
  });

  // Build report counters
  const statusCount = {};
  results.forEach((item) => {
    const status = item.status || "unknown";
    if (!statusCount[status]) statusCount[status] = 0;
    statusCount[status]++;
  });

  // Append report to CSV
  rows.push("");
  rows.push("--- REPORT ---");

  Object.keys(statusCount).forEach((status) => {
    rows.push(`${status},${statusCount[status]}`);
  });

  // Write CSV file
  fs.writeFileSync(filePath, rows.join("\n"));
}

async function fetchAllTokenStatuses(queueId) {
  try {
    const queueDocRef = db.doc(`queue generation/${queueId}`);

    // FETCH ALL TOKENS
    const tokenSnap = await db.collection("queue_token")
      .where("queueref", "==", queueDocRef)
      .get();

    if (tokenSnap.empty) return;

    const results = [];

    // LOOP TOKENS
    for (const tokenDoc of tokenSnap.docs) {
      const tokenID = tokenDoc.id;
      const tokenData = tokenDoc.data();
      const tokenRef = db.doc(`queue_token/${tokenID}`);
      const profileName = tokenData.profile_name || "";

      // FIND DELIVERABLES
      const deliverableSnap = await db.collection("deliverables")
        .where("fileref", "array-contains", tokenRef)
        .get();

      if (deliverableSnap.empty) {
        results.push({
          queueId,
          tokenID,
          profile_name: profileName,
          deliverableID: "",
          participantproductid: "",
          status: "no_deliverable"
        });
        continue;
      }

      // MULTIPLE DELIVERABLES POSSIBLE
      for (const delDoc of deliverableSnap.docs) {
        const deliverableData = delDoc.data();
        const participantproductid = deliverableData.participantproductid;

        // FETCH PARTICIPANT PRODUCT
        const participantDoc = await db
          .collection("participantsproduct")
          .doc(participantproductid)
          .get();

        if (!participantDoc.exists) {
          results.push({
            queueId,
            tokenID,
            profile_name: profileName,
            deliverableID: delDoc.id,
            participantproductid,
            status: "participant_not_found"
          });
          continue;
        }

        const status = participantDoc.data().status;

        // ADD ROW
        results.push({
          queueId,
          tokenID,
          profile_name: profileName,
          deliverableID: delDoc.id,
          participantproductid,
          status
        });
      }
    }

    // SAVE CSV + REPORT
    saveResultsToCSVWithReport(results);

  } catch (error) {
    // Silent mode: no logs
  }
}

fetchAllTokenStatuses("1tsdQAgaBg0AoDlQWVNh");
