# 🚀 Decentralized Crowdfunding for Open-Source Projects

Welcome to a revolutionary way to fund and manage open-source projects on the blockchain! This Web3 project addresses the real-world problem of trust and accountability in crowdfunding, where backers often face risks of project abandonment or mismanagement. Using the Stacks blockchain and Clarity smart contracts, creators can set up projects with verifiable milestones, and funds are released conditionally only upon community-verified completion. This ensures transparency, reduces scams, and incentivizes delivery.

## ✨ Features

🔒 Create projects with defined milestones and funding goals  
💰 Backers contribute STX (Stacks tokens) to an escrow  
📅 Milestone-based fund releases tied to verifiable achievements  
🗳️ Community voting for milestone verification  
🔄 Refund mechanisms for unmet milestones  
📊 Track project progress and funding status  
✅ Immutable audit trail of all actions  
🚫 Anti-fraud measures like creator reputation scores  
🌐 Integration with decentralized storage for proof uploads (e.g., via Gaia)  

## 🛠 How It Works

**For Project Creators**  
- Define your project: Set a funding goal, description, and 3-5 milestones with clear deliverables.  
- Deploy the project via the ProjectFactory contract.  
- Upload proofs (e.g., code commits, demos) to decentralized storage and submit for verification.  
- Once a milestone is verified by voters, funds are automatically released to you.  

**For Backers**  
- Browse active projects and contribute STX to the ProjectEscrow.  
- Vote on milestone completions using governance tokens earned from participation.  
- If milestones aren't met by deadlines, trigger refunds through the RefundManager.  

**For Verifiers/Community**  
- Stake tokens to become a verifier via the VerifierRegistry.  
- Review submitted proofs and vote on milestone status.  
- Earn rewards for accurate voting, penalized for bad faith actions.  

That's it! Funds flow securely, and everyone wins with accountability.

## 📜 Smart Contracts Overview

This project involves 8 smart contracts written in Clarity, each handling a specific aspect for modularity and security. Here's a breakdown:

1. **ProjectFactory.clar**  
   - Creates new project instances.  
   - Stores project metadata (title, description, funding goal, creator address).  
   - Emits events for new projects.  

2. **MilestoneManager.clar**  
   - Defines and tracks project milestones (description, deadline, required proofs).  
   - Allows creators to submit completion proofs (hashes linking to off-chain storage).  
   - Queries milestone status.  

3. **ProjectEscrow.clar**  
   - Holds contributed funds in escrow per project.  
   - Accepts contributions from backers.  
   - Releases funds proportionally upon verified milestones.  

4. **VerifierRegistry.clar**  
   - Registers community verifiers who stake tokens.  
   - Manages verifier lists and staking logic.  
   - Handles unstaking with slashable penalties for misconduct.  

5. **VotingGovernance.clar**  
   - Facilitates voting on milestone verifications.  
   - Uses weighted voting based on staked tokens or governance NFTs.  
   - Tallies votes and determines outcomes (e.g., 51% approval threshold).  

6. **RefundManager.clar**  
   - Triggers refunds if milestones fail or projects are abandoned.  
   - Calculates proportional refunds based on unmet goals.  
   - Integrates with escrow for fund distribution.  

7. **ReputationTracker.clar**  
   - Tracks creator and verifier reputation scores.  
   - Updates scores based on successful/failed milestones and voting accuracy.  
   - Queries to influence future project visibility or voting weights.  

8. **RewardDistributor.clar**  
   - Distributes rewards to verifiers for participation.  
   - Sources rewards from a small fee on contributions or project success bonuses.  
   - Ensures fair allocation using on-chain calculations.  

These contracts interact seamlessly: For example, MilestoneManager calls VotingGovernance for verification, which then triggers ProjectEscrow for releases. All are auditable and upgradable via a proxy pattern if needed.

## 🏗️ Getting Started

Clone the repo, install Clarity tools, and deploy to Stacks testnet. Test by creating a sample project, funding it, and simulating milestone verifications. Let's build a more trustworthy open-source ecosystem! 🚀