describe("Fetch All Tokens for Queue", () => {
  it("Gets all tokens for given queueId", () => {
    // Define the queueId before using it
    const queueId = "1tsdQAgaBg0AoDlQWVNh";  

    cy.task("getTokensByQueue", { queueId }).then((result) => {
      cy.log(JSON.stringify(result, null, 2));
      expect(result.success, result.reason).to.eq(true);

      // Optional: log or assert deliverables
      result.tokens.forEach(token => {
        cy.log(`Token: ${token.token_id}, fileref: ${token.filerefPath}, participantproductId: ${token.participantproductId}, status: ${token.participantStatus}`);
      });
    });
  });
});
