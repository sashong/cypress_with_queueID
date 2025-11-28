describe("Select Queue & Fetch Statuses", () => {

  it("User selects a queue and results appear on UI", () => {

    cy.visit("cypress/fixtures/selector.html");

    cy.task("getAllQueueIds").then(queues => {

      cy.document().then(doc => {
        const list = doc.getElementById("queue-list");
        list.innerHTML = "";

        queues.forEach(q => {
          const btn = doc.createElement("button");
          btn.textContent = `${q.name}`;

          btn.onclick = () => {
            doc.getElementById("selection").setAttribute("data-queue", q.id);
            list.innerHTML = ""; 
          };

          list.appendChild(btn);
        });
      });

    });

    cy.get("#selection", { timeout: 300000 })
      .should($el => {
        const val = $el.attr("data-queue");
        expect(val).to.not.equal(""); 
      })
      .then($el => {

        const chosenQueueId = $el.attr("data-queue");

        cy.task("fetchStatusesForQueue", { queueId: chosenQueueId })
          .then(results => {

            cy.document().then(doc => {
              const statusCount = {};

              results.forEach(r => {
                const st = r.status || "unknown";
                statusCount[st] = (statusCount[st] || 0) + 1;
              });

              let reportText = "--- STATUS REPORT ---\n";
              Object.keys(statusCount).forEach(key => {
                reportText += `${key}: ${statusCount[key]}\n`;
              });
              reportText += "----------------------";

              const reportBox = doc.getElementById("report");
              reportBox.textContent = reportText;
              reportBox.style.display = "block";

              doc.getElementById("result-title").style.display = "block";

              const tbody = doc.getElementById("results-body");
              const table = doc.getElementById("results-table");
              table.style.display = "table";

              tbody.innerHTML = "";

              results.forEach(r => {
                const tr = doc.createElement("tr");

                tr.innerHTML = `
                  <td>${r.tokenID}</td>
                  <td>${r.profile_name || ""}</td>
                  <td>${r.deliverableID}</td>
                  <td>${r.participantproductid}</td>
                  <td>${r.status}</td>
                `;

                tbody.appendChild(tr);
              });
            });

          });
      });

  });

});
