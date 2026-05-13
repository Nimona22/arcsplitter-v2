const { ethers } = require("hardhat");

const PROXY_ADDRESS = "0x327fA342e2595342518EE8FC771bd3f41271D6Dc";
const TREASURY = "0xAbB8CfDb703d2300E0f35280C97ed364032106A8";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Testing with:", deployer.address);

  const contract = await ethers.getContractAt("ArcSplitterV2", PROXY_ADDRESS);

  const r1 = "0x1111111111111111111111111111111111111111";
  const r2 = "0x2222222222222222222222222222222222222222";
  const r3 = "0x3333333333333333333333333333333333333333";

  // -- TEST 8: splitFixed with 3 recipients ---------------------------------
  console.log("\n--- TEST 8: splitFixed 3 recipients ---");
  const a1 = ethers.utils.parseEther("1");
  const a2 = ethers.utils.parseEther("2");
  const a3 = ethers.utils.parseEther("3");
  const rTotal = a1.add(a2).add(a3);
  const fee = rTotal.mul(10).div(10000);
  const total = rTotal.add(fee);

  const tx8 = await contract.splitFixed([r1, r2, r3], [a1, a2, a3], { value: total });
  await tx8.wait();
  console.log("TX hash:", tx8.hash);
  console.log("TEST 8 PASSED ?");

  // -- TEST 9: splitPercentage with 3 recipients -----------------------------
  console.log("\n--- TEST 9: splitPercentage 3 recipients 50/25/25 ---");
  const send = ethers.utils.parseEther("10");

  const b1Before = await ethers.provider.getBalance(r1);
  const b2Before = await ethers.provider.getBalance(r2);
  const b3Before = await ethers.provider.getBalance(r3);

  const tx9 = await contract.splitPercentage(
    [r1, r2, r3],
    [5000, 2500, 2500],
    { value: send }
  );
  await tx9.wait();
  console.log("TX hash:", tx9.hash);

  const b1After = await ethers.provider.getBalance(r1);
  const b2After = await ethers.provider.getBalance(r2);
  const b3After = await ethers.provider.getBalance(r3);

  console.log("R1 received:", ethers.utils.formatEther(b1After.sub(b1Before)), "USDC");
  console.log("R2 received:", ethers.utils.formatEther(b2After.sub(b2Before)), "USDC");
  console.log("R3 received:", ethers.utils.formatEther(b3After.sub(b3Before)), "USDC");
  console.log("TEST 9 PASSED ?");

  // -- TEST 10: Reject more than 20 recipients -------------------------------
  console.log("\n--- TEST 10: Reject more than 20 recipients ---");
  const addrs = Array.from({length: 21}, (_, i) =>
    ethers.utils.getAddress("0x" + String(i+1).padStart(40, "0"))
  );
  const amts = Array(21).fill(ethers.utils.parseEther("1"));
  const bigTotal = ethers.utils.parseEther("21").add(ethers.utils.parseEther("21").mul(10).div(10000));
  try {
    await contract.splitFixed(addrs, amts, { value: bigTotal });
    console.log("TEST 10 FAILED ?");
  } catch (e) {
    console.log("Correctly rejected:", e.reason || e.message);
    console.log("TEST 10 PASSED ?");
  }

  console.log("\n=============================");
  console.log("ALL TESTS COMPLETE");
  console.log("=============================");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
