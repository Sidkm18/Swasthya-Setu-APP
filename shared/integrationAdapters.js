export class VaccinationPlatformAdapter {
  async getBeneficiary() { throw new Error("Not implemented"); }
  async getVaccinationRecord() { throw new Error("Not implemented"); }
  async getSession() { throw new Error("Not implemented"); }
}

export class ColdChainPlatformAdapter {
  async getFacility() { throw new Error("Not implemented"); }
  async getInventory() { throw new Error("Not implemented"); }
  async getColdChainStatus() { throw new Error("Not implemented"); }
}

export class MockUwinAdapter extends VaccinationPlatformAdapter {
  constructor() { super(); this.source = "Demo / Synthetic Data"; }
  async getBeneficiary(id) { return { id, name: "Synthetic Beneficiary", source: this.source }; }
  async getVaccinationRecord(id) { return { id, status: "synthetic", source: this.source }; }
  async getSession(id) { return { id, facilityId: "FAC-DEMO-001", source: this.source }; }
}

export class MockEvinAdapter extends ColdChainPlatformAdapter {
  constructor() { super(); this.source = "Demo / Synthetic Data"; }
  async getFacility(id) { return { id, name: "Synthetic Cold Chain Facility", source: this.source }; }
  async getInventory(id) { return { id, items: [], source: this.source }; }
  async getColdChainStatus(id) { return { id, status: "synthetic", source: this.source }; }
}

export function getIntegrationAdapters() {
  return { uwin: new MockUwinAdapter(), evin: new MockEvinAdapter() };
}
