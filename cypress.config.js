// const { defineConfig } = require("cypress");
// const admin = require("firebase-admin");
// const path = require("path");
// const fs = require("fs");

// if (!admin.apps.length) {
//   admin.initializeApp({
//     credential: admin.credential.cert(
//       require(path.resolve("serviceAccountKey.json"))
//     ),
//   });
// }

// const db = admin.firestore();

// function saveResultsToCSVWithReport(results, filePath = "output/results.csv") {
//   const folder = path.dirname(filePath);
//   if (!fs.existsSync(folder)) fs.mkdirSync(folder);

//   const headers = [
//     "queueId",
//     "tokenID",
//     "profile_name",
//     "deliverableID",
//     "participantproductid",
//     "status"
//   ];

//   const rows = [headers.join(",")];

//   results.forEach((item) => {
//     rows.push([
//       item.queueId,
//       item.tokenID,
//       item.profile_name ? `"${item.profile_name.replace(/"/g, '""')}"` : "",
//       item.deliverableID,
//       item.participantproductid,
//       item.status
//     ].join(","));
//   });

//   // REPORT
//   const statusCount = {};
//   results.forEach((item) => {
//     statusCount[item.status] = (statusCount[item.status] || 0) + 1;
//   });

//   rows.push("");
//   rows.push("--- REPORT ---");
//   Object.keys(statusCount).forEach((status) => {
//     rows.push(`${status},${statusCount[status]}`);
//   });

//   fs.writeFileSync(filePath, rows.join("\n"));
// }

// async function fetchAllTokenStatuses(queueId) {
//   const queueRef = db.doc(`queue generation/${queueId}`);
//   const tokenSnap = await db.collection("queue_token")
//     .where("queueref", "==", queueRef)
//     .where("stagestatus", "==", "Approved")
//     .where("tokenstatus", "==", "Active")
//     .get();

//   const results = [];

//   for (const tokenDoc of tokenSnap.docs) {
//     const tokenID = tokenDoc.id;
//     const data = tokenDoc.data();
//     const tokenRef = db.doc(`queue_token/${tokenID}`);

//     const deliverableSnap = await db.collection("deliverables").where("fileref", "array-contains", tokenRef).get();

//     if (deliverableSnap.empty) {
//       results.push({
//         queueId,
//         tokenID,
//         profile_name: data.profile_name || "",
//         deliverableID: "",
//         participantproductid: "",
//         status: "no_deliverable"
//       });
//       continue;
//     }

//     for (const delDoc of deliverableSnap.docs) {
//       const del = delDoc.data();
//       const ppID = del.participantproductid;

//       const ppDoc = await db.collection("participantsproduct").doc(ppID).get();

//       const status = ppDoc.exists ? ppDoc.data().status : "participant_not_found";

//       results.push({
//         queueId,
//         tokenID,
//         profile_name: data.profile_name || "",
//         deliverableID: delDoc.id,
//         participantproductid: ppID,
//         status
//       });
//     }
//   }

//   return results;
// }

// module.exports = defineConfig({
//   e2e: {
//     setupNodeEvents(on, config) {

//       on("task", {
//         async fetchStatusesForQueue({ queueId }) {
//           const results = await fetchAllTokenStatuses(queueId);
//           saveResultsToCSVWithReport(results);
//           return results; 
//         },
//       });

//       return config;
//     },
//   },
// });

const { defineConfig } = require("cypress");
const admin = require("firebase-admin");
const fs = require("fs");
const path = require("path");

// Firebase init
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(
      require(path.resolve("serviceAccountKey.json"))
    ),
  });
}

const db = admin.firestore();

// Get all queue IDs
async function getAllQueueIds() {
  const snap = await db.collection("queue generation").get();
  return snap.docs.map(d => ({
    id: d.id,
    name: d.data().queuename || "Unnamed Queue"
  }));
}

// Save CSV with summary
function saveResultsToCSVWithReport(results, filePath = "output/results.csv") {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir);

  const headers = [
    "queueId","tokenID","profile_name",
    "deliverableID","participantproductid","status"
  ];

  const rows = [headers.join(",")];

  for (const r of results) {
    rows.push([
      r.queueId,
      r.tokenID,
      `"${(r.profile_name || "").replace(/"/g, '""')}"`,
      r.deliverableID,
      r.participantproductid,
      r.status
    ].join(","));
  }

  const statusCount = {};
  results.forEach(r => {
    statusCount[r.status] = (statusCount[r.status] || 0) + 1;
  });

  rows.push("");
  rows.push("--- REPORT ---");
  Object.entries(statusCount).forEach(([key, val]) => {
    rows.push(`${key},${val}`);
  });

  fs.writeFileSync(filePath, rows.join("\n"));
}

// Fetch token → deliverables → participantproduct statuses
async function fetchAllTokenStatuses(queueId) {

  const queueRef = db.doc(`queue generation/${queueId}`);

  const tokenSnap = await db.collection("queue_token")
    .where("queueref", "==", queueRef)
    .where("stagestatus", "==", "Approved")
    .where("tokenstatus", "==", "Active")
    .get();

  const results = [];

  for (const t of tokenSnap.docs) {
    const tokenID = t.id;
    const data = t.data();
    const tokenRef = db.doc(`queue_token/${tokenID}`);

    const delSnap = await db.collection("deliverables")
      .where("fileref", "array-contains", tokenRef)
      .get();

    if (delSnap.empty) {
      results.push({
        queueId,
        tokenID,
        profile_name: data.profile_name || "",
        deliverableID: "",
        participantproductid: "",
        status: "no_deliverable"
      });
      continue;
    }

    for (const del of delSnap.docs) {
      const d = del.data();
      const ppID = d.participantproductid;

      const ppDoc = await db.collection("participantsproduct").doc(ppID).get();
      const status = ppDoc.exists ? ppDoc.data().status : "not_found";

      results.push({
        queueId,
        tokenID,
        profile_name: data.profile_name || "",
        deliverableID: del.id,
        participantproductid: ppID,
        status
      });
    }
  }

  return results;
}

module.exports = defineConfig({
  e2e: {
    taskTimeout: 300000,        // 🔥 KEY FIX (5 minutes)
    defaultCommandTimeout: 60000,
    setupNodeEvents(on, config) {

      on("task", {

        getAllQueueIds,

        async fetchStatusesForQueue({ queueId }) {
          const results = await fetchAllTokenStatuses(queueId);
          saveResultsToCSVWithReport(results);
          return results;
        }

      });

      return config;
    },
  },
});
