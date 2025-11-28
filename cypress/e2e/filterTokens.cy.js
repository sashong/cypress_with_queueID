describe("Fetch All Token Statuses", () => {
  it("Fetch and log results", () => {

    const queueId = "1tsdQAgaBg0AoDlQWVNh";

    cy.task("fetchStatusesForQueue", { queueId })
      .then((results) => {
        cy.log(JSON.stringify(results, null, 2));
      });

  });
});
