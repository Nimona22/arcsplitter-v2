const { ethers, upgrades } = require("hardhat");

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying with:", deployer.address);

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log("Balance:", ethers.utils.formatEther(balance), "USDC");

  const ArcSplitterV2 = await ethers.getContractFactory("ArcSplitterV2");

  console.log("Deploying proxy...");
  const proxy = await upgrades.deployProxy(ArcSplitterV2, [], {
    initializer: "initialize",
    kind: "uups",
  });

  await proxy.deployed();

  console.log("Proxy deployed to:", proxy.address);

  const treasury = await proxy.treasury();
  console.log("Treasury address:", treasury);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
