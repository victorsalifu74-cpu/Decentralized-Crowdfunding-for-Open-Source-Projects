import { describe, it, expect, beforeEach } from "vitest";

const ERR_NOT_AUTHORIZED = 100;
const ERR_PROJECT_NOT_FOUND = 101;
const ERR_MILESTONE_NOT_VERIFIED = 102;
const ERR_INSUFFICIENT_FUNDS = 103;
const ERR_INVALID_PROJECT_ID = 104;
const ERR_INVALID_AMOUNT = 105;
const ERR_INVALID_MILESTONE_ID = 106;
const ERR_PROJECT_COMPLETED = 107;
const ERR_PROJECT_CANCELLED = 108;
const ERR_ALREADY_CONTRIBUTED = 109;
const ERR_REFUND_NOT_ALLOWED = 110;
const ERR_INVALID_RECIPIENT = 111;
const ERR_INVALID_STATUS = 112;
const ERR_MAX_CONTRIBUTIONS_EXCEEDED = 113;
const ERR_INVALID_DEADLINE = 114;
const ERR_DEADLINE_PASSED = 115;
const ERR_INVALID_FEE_RATE = 116;
const ERR_FEE_TRANSFER_FAILED = 117;
const ERR_INVALID_OWNER = 118;
const ERR_OWNER_ALREADY_SET = 119;
const ERR_INVALID_VERIFIER = 120;
const ERR_VERIFICATION_FAILED = 121;
const ERR_INVALID_CONTRIBUTION_LIMIT = 122;
const ERR_INVALID_RELEASE_PERCENT = 123;
const ERR_PERCENTAGE_EXCEEDED = 124;
const ERR_INVALID_CURRENCY = 125;
const ERR_CURRENCY_MISMATCH = 126;
const ERR_INVALID_LOCATION = 127;
const ERR_LOCATION_MISMATCH = 128;
const ERR_INVALID_GROUP_TYPE = 129;
const ERR_GROUP_TYPE_MISMATCH = 130;

interface Project {
  creator: string;
  fundingGoal: number;
  currentFunds: number;
  milestoneCount: number;
  completedMilestones: number;
  deadline: number;
  status: number;
  currency: string;
  location: string;
  groupType: string;
}

interface Milestone {
  description: string;
  releasePercent: number;
  verified: boolean;
  verifier: string;
  proofHash: Buffer;
}

interface Contribution {
  amount: number;
  timestamp: number;
  refunded: boolean;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class ProjectEscrowMock {
  state: {
    owner: string;
    platformFeeRate: number;
    maxContributionsPerProject: number;
    verifierContract: string | null;
    projects: Map<number, Project>;
    milestones: Map<string, Milestone>;
    contributions: Map<string, Contribution>;
    projectContributors: Map<number, string[]>;
  } = {
    owner: "ST1TEST",
    platformFeeRate: 5,
    maxContributionsPerProject: 1000,
    verifierContract: null,
    projects: new Map(),
    milestones: new Map(),
    contributions: new Map(),
    projectContributors: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1TEST";
  stxTransfers: Array<{ amount: number; from: string; to: string }> = [];

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      owner: "ST1TEST",
      platformFeeRate: 5,
      maxContributionsPerProject: 1000,
      verifierContract: null,
      projects: new Map(),
      milestones: new Map(),
      contributions: new Map(),
      projectContributors: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1TEST";
    this.stxTransfers = [];
  }

  setOwner(newOwner: string): Result<boolean> {
    if (this.caller !== this.state.owner) return { ok: false, value: ERR_NOT_AUTHORIZED };
    this.state.owner = newOwner;
    return { ok: true, value: true };
  }

  setPlatformFeeRate(newRate: number): Result<boolean> {
    if (this.caller !== this.state.owner) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (newRate > 10) return { ok: false, value: ERR_INVALID_FEE_RATE };
    this.state.platformFeeRate = newRate;
    return { ok: true, value: true };
  }

  setVerifierContract(contract: string): Result<boolean> {
    if (this.caller !== this.state.owner) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (this.state.verifierContract !== null) return { ok: false, value: ERR_OWNER_ALREADY_SET };
    this.state.verifierContract = contract;
    return { ok: true, value: true };
  }

  createProject(
    projectId: number,
    fundingGoal: number,
    milestoneCount: number,
    deadline: number,
    currency: string,
    location: string,
    groupType: string
  ): Result<boolean> {
    if (this.state.projects.has(projectId)) return { ok: false, value: ERR_PROJECT_NOT_FOUND };
    if (fundingGoal <= 0) return { ok: false, value: ERR_INVALID_AMOUNT };
    if (deadline <= this.blockHeight) return { ok: false, value: ERR_INVALID_DEADLINE };
    if (!["STX", "USD", "BTC"].includes(currency)) return { ok: false, value: ERR_INVALID_CURRENCY };
    if (!location || location.length > 100) return { ok: false, value: ERR_INVALID_LOCATION };
    if (!["open-source", "community", "research"].includes(groupType)) return { ok: false, value: ERR_INVALID_GROUP_TYPE };
    this.state.projects.set(projectId, {
      creator: this.caller,
      fundingGoal,
      currentFunds: 0,
      milestoneCount,
      completedMilestones: 0,
      deadline,
      status: 0,
      currency,
      location,
      groupType,
    });
    this.state.projectContributors.set(projectId, []);
    return { ok: true, value: true };
  }

  addMilestone(
    projectId: number,
    milestoneId: number,
    description: string,
    releasePercent: number,
    proofHash: Buffer
  ): Result<boolean> {
    const project = this.state.projects.get(projectId);
    if (!project) return { ok: false, value: ERR_PROJECT_NOT_FOUND };
    if (project.creator !== this.caller) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (milestoneId <= 0 || milestoneId > project.milestoneCount) return { ok: false, value: ERR_INVALID_MILESTONE_ID };
    if (releasePercent <= 0 || releasePercent > 100) return { ok: false, value: ERR_INVALID_RELEASE_PERCENT };
    const key = `${projectId}-${milestoneId}`;
    this.state.milestones.set(key, {
      description,
      releasePercent,
      verified: false,
      verifier: this.caller,
      proofHash,
    });
    return { ok: true, value: true };
  }

  contribute(projectId: number, amount: number): Result<boolean> {
    const project = this.state.projects.get(projectId);
    if (!project) return { ok: false, value: ERR_PROJECT_NOT_FOUND };
    if (this.blockHeight >= project.deadline) return { ok: false, value: ERR_DEADLINE_PASSED };
    if (project.status !== 0) return { ok: false, value: ERR_INVALID_STATUS };
    if (amount <= 0) return { ok: false, value: ERR_INVALID_AMOUNT };
    const contribKey = `${projectId}-${this.caller}`;
    if (this.state.contributions.has(contribKey)) return { ok: false, value: ERR_ALREADY_CONTRIBUTED };
    this.stxTransfers.push({ amount, from: this.caller, to: "contract" });
    project.currentFunds += amount;
    this.state.projects.set(projectId, project);
    this.state.contributions.set(contribKey, {
      amount,
      timestamp: this.blockHeight,
      refunded: false,
    });
    const contributors = this.state.projectContributors.get(projectId) || [];
    contributors.push(this.caller);
    this.state.projectContributors.set(projectId, contributors);
    const fee = Math.floor(amount * (this.state.platformFeeRate / 100));
    this.stxTransfers.push({ amount: fee, from: "contract", to: this.state.owner });
    return { ok: true, value: true };
  }

  verifyMilestone(projectId: number, milestoneId: number): Result<boolean> {
    const project = this.state.projects.get(projectId);
    if (!project) return { ok: false, value: ERR_PROJECT_NOT_FOUND };
    const key = `${projectId}-${milestoneId}`;
    const milestone = this.state.milestones.get(key);
    if (!milestone) return { ok: false, value: ERR_INVALID_MILESTONE_ID };
    if (this.state.verifierContract !== this.caller) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (milestone.verified) return { ok: false, value: ERR_MILESTONE_NOT_VERIFIED };
    if (project.status !== 0) return { ok: false, value: ERR_INVALID_STATUS };
    milestone.verified = true;
    milestone.verifier = this.caller;
    this.state.milestones.set(key, milestone);
    const releaseAmount = Math.floor((project.currentFunds * milestone.releasePercent) / 100);
    this.stxTransfers.push({ amount: releaseAmount, from: "contract", to: project.creator });
    project.currentFunds -= releaseAmount;
    project.completedMilestones += 1;
    if (project.completedMilestones === project.milestoneCount) {
      project.status = 1;
    }
    this.state.projects.set(projectId, project);
    return { ok: true, value: true };
  }

  requestRefund(projectId: number): Result<boolean> {
    const project = this.state.projects.get(projectId);
    if (!project) return { ok: false, value: ERR_PROJECT_NOT_FOUND };
    const contribKey = `${projectId}-${this.caller}`;
    const contrib = this.state.contributions.get(contribKey);
    if (!contrib) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (this.blockHeight <= project.deadline) return { ok: false, value: ERR_REFUND_NOT_ALLOWED };
    if (project.status !== 0) return { ok: false, value: ERR_INVALID_STATUS };
    if (contrib.refunded) return { ok: false, value: ERR_REFUND_NOT_ALLOWED };
    this.stxTransfers.push({ amount: contrib.amount, from: "contract", to: this.caller });
    contrib.refunded = true;
    this.state.contributions.set(contribKey, contrib);
    project.currentFunds -= contrib.amount;
    this.state.projects.set(projectId, project);
    return { ok: true, value: true };
  }

  cancelProject(projectId: number): Result<boolean> {
    const project = this.state.projects.get(projectId);
    if (!project) return { ok: false, value: ERR_PROJECT_NOT_FOUND };
    if (project.creator !== this.caller) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (project.status !== 0) return { ok: false, value: ERR_INVALID_STATUS };
    project.status = 2;
    this.state.projects.set(projectId, project);
    return { ok: true, value: true };
  }

  getProjectStatus(projectId: number): Result<number> {
    const project = this.state.projects.get(projectId);
    if (!project) return { ok: false, value: ERR_PROJECT_NOT_FOUND };
    return { ok: true, value: project.status };
  }

  getCurrentFunds(projectId: number): Result<number> {
    const project = this.state.projects.get(projectId);
    if (!project) return { ok: false, value: ERR_PROJECT_NOT_FOUND };
    return { ok: true, value: project.currentFunds };
  }

  getCompletedMilestones(projectId: number): Result<number> {
    const project = this.state.projects.get(projectId);
    if (!project) return { ok: false, value: ERR_PROJECT_NOT_FOUND };
    return { ok: true, value: project.completedMilestones };
  }
}

describe("ProjectEscrow", () => {
  let contract: ProjectEscrowMock;

  beforeEach(() => {
    contract = new ProjectEscrowMock();
    contract.reset();
  });

  it("creates a project successfully", () => {
    const result = contract.createProject(1, 10000, 3, 100, "STX", "Global", "open-source");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const project = contract.state.projects.get(1);
    expect(project?.fundingGoal).toBe(10000);
    expect(project?.milestoneCount).toBe(3);
    expect(project?.deadline).toBe(100);
    expect(project?.currency).toBe("STX");
    expect(project?.location).toBe("Global");
    expect(project?.groupType).toBe("open-source");
  });

  it("rejects duplicate project creation", () => {
    contract.createProject(1, 10000, 3, 100, "STX", "Global", "open-source");
    const result = contract.createProject(1, 20000, 4, 200, "USD", "Local", "community");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_PROJECT_NOT_FOUND);
  });

  it("adds a milestone successfully", () => {
    contract.createProject(1, 10000, 3, 100, "STX", "Global", "open-source");
    const proofHash = Buffer.from("proofhash123456789012345678901234");
    const result = contract.addMilestone(1, 1, "First milestone", 30, proofHash);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const milestone = contract.state.milestones.get("1-1");
    expect(milestone?.description).toBe("First milestone");
    expect(milestone?.releasePercent).toBe(30);
    expect(milestone?.proofHash).toEqual(proofHash);
  });

  it("rejects invalid milestone id", () => {
    contract.createProject(1, 10000, 3, 100, "STX", "Global", "open-source");
    const proofHash = Buffer.from("proofhash123456789012345678901234");
    const result = contract.addMilestone(1, 4, "Invalid milestone", 30, proofHash);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_MILESTONE_ID);
  });

  it("contributes successfully", () => {
    contract.createProject(1, 10000, 3, 100, "STX", "Global", "open-source");
    const result = contract.contribute(1, 500);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const project = contract.state.projects.get(1);
    expect(project?.currentFunds).toBe(500);
    const contrib = contract.state.contributions.get("1-ST1TEST");
    expect(contrib?.amount).toBe(500);
    expect(contract.stxTransfers).toEqual([
      { amount: 500, from: "ST1TEST", to: "contract" },
      { amount: 25, from: "contract", to: "ST1TEST" },
    ]);
  });

  it("rejects contribution after deadline", () => {
    contract.createProject(1, 10000, 3, 100, "STX", "Global", "open-source");
    contract.blockHeight = 101;
    const result = contract.contribute(1, 500);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_DEADLINE_PASSED);
  });

  it("rejects verification by non-verifier", () => {
    contract.createProject(1, 10000, 3, 100, "STX", "Global", "open-source");
    const proofHash = Buffer.from("proofhash123456789012345678901234");
    contract.addMilestone(1, 1, "First milestone", 30, proofHash);
    const result = contract.verifyMilestone(1, 1);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("requests refund successfully", () => {
    contract.createProject(1, 10000, 3, 100, "STX", "Global", "open-source");
    contract.contribute(1, 500);
    contract.blockHeight = 101;
    const result = contract.requestRefund(1);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const project = contract.state.projects.get(1);
    expect(project?.currentFunds).toBe(0);
    const contrib = contract.state.contributions.get("1-ST1TEST");
    expect(contrib?.refunded).toBe(true);
    expect(contract.stxTransfers[contract.stxTransfers.length - 1]).toEqual({ amount: 500, from: "contract", to: "ST1TEST" });
  });

  it("rejects refund before deadline", () => {
    contract.createProject(1, 10000, 3, 100, "STX", "Global", "open-source");
    contract.contribute(1, 500);
    const result = contract.requestRefund(1);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_REFUND_NOT_ALLOWED);
  });

  it("cancels project successfully", () => {
    contract.createProject(1, 10000, 3, 100, "STX", "Global", "open-source");
    const result = contract.cancelProject(1);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const project = contract.state.projects.get(1);
    expect(project?.status).toBe(2);
  });

  it("rejects cancel by non-creator", () => {
    contract.createProject(1, 10000, 3, 100, "STX", "Global", "open-source");
    contract.caller = "ST2FAKE";
    const result = contract.cancelProject(1);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("gets project status correctly", () => {
    contract.createProject(1, 10000, 3, 100, "STX", "Global", "open-source");
    const result = contract.getProjectStatus(1);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);
  });

  it("gets current funds correctly", () => {
    contract.createProject(1, 10000, 3, 100, "STX", "Global", "open-source");
    contract.contribute(1, 500);
    const result = contract.getCurrentFunds(1);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(500);
  });

  it("sets platform fee rate successfully", () => {
    const result = contract.setPlatformFeeRate(7);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.platformFeeRate).toBe(7);
  });

  it("rejects invalid fee rate", () => {
    const result = contract.setPlatformFeeRate(11);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_FEE_RATE);
  });
});