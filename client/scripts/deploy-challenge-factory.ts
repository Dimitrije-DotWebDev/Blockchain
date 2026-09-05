import { network } from "hardhat";

const connection = await network.create();
const { ethers, networkName } = connection;

if (networkName !== "sepolia") {
  throw new Error(
    `Refusing to deploy to "${networkName}". Use the sepolia network.`,
  );
}

const chainId = (await ethers.provider.getNetwork()).chainId;

if (chainId !== 11155111n) {
  throw new Error(
    `Refusing to deploy to chain ID ${chainId}. Expected Sepolia (11155111).`,
  );
}

const [deployer] = await ethers.getSigners();
const deployerAddress = await deployer.getAddress();
const balance = await ethers.provider.getBalance(deployerAddress);

console.log(`Deploying ChallengeFactory from: ${deployerAddress}`);
console.log(`Deployer balance: ${ethers.formatEther(balance)} SepoliaETH`);

if (balance === 0n) {
  throw new Error("The deployment wallet has no SepoliaETH for gas.");
}

const factory = await ethers.deployContract("ChallengeFactory");
const deploymentTransaction = factory.deploymentTransaction();

if (!deploymentTransaction) {
  throw new Error("Deployment transaction was not created.");
}

console.log(`Transaction hash: ${deploymentTransaction.hash}`);
console.log("Waiting for the deployment transaction to be confirmed...");

await factory.waitForDeployment();

const factoryAddress = await factory.getAddress();
const implementationAddress = await factory.implementation();

console.log(`ChallengeFactory address: ${factoryAddress}`);
console.log(`ActivityChallenge implementation: ${implementationAddress}`);
console.log(
  `Sepolia Etherscan: https://sepolia.etherscan.io/address/${factoryAddress}`,
);
console.log(
  "Copy the ChallengeFactory address into src/app/blockchain/config/blockchain.config.ts.",
);
