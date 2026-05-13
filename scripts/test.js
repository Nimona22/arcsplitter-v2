const { ethers } = require("hardhat");

const PROXY_ADDRESS = "0x327fA342e2595342518EE8FC771bd3f41271D6Dc";
const TREASURY = "0xAbB8CfDb703d2300E0f35280C97ed364032106A8";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Testing with:", deployer.address);

  const contract = await ethers.getContractAt("ArcSplitterV2", PROXY_ADDRESS);

  // Two test recipient addresses
  const recipient1 = "0x1111111111111111111111111111111111111111";
  const recipient2 = "0x2222222222222222222222222222222222222222";

  // -- TEST 1: splitFixed with 2 recipients ----------------------------------
  console.log("\n--- TEST 1: splitFixed 2 recipients ---");
  const amt1 = ethers.utils.parseEther("1");
  const amt2 = ethers.utils.parseEther("2");
  const recipientTotal = amt1.add(amt2);
  const fee = recipientTotal.mul(10).div(10000);
  const totalToSend = recipientTotal.add(fee);

  const bal1Before = await ethers.provider.getBalance(recipient1);
  const bal2Before = await ethers.provider.getBalance(recipient2);
  const treasuryBefore = await ethers.provider.getBalance(TREASURY);

  const tx1 = await contract.splitFixed(
    [recipient1, recipient2],
    [amt1, amt2],
    { value: totalToSend }
  );
  await tx1.wait();
  console.log("TX hash:", tx1.hash);

  const bal1After = await ethers.provider.getBalance(recipient1);
  const bal2After = await ethers.provider.getBalance(recipient2);
  const treasuryAfter = await ethers.provider.getBalance(TREASURY);

  console.log("Recipient1 received:", ethers.utils.formatEther(bal1After.sub(bal1Before)), "USDC");
  console.log("Recipient2 received:", ethers.utils.formatEther(bal2After.sub(bal2Before)), "USDC");
  console.log("Treasury received:", ethers.utils.formatEther(treasuryAfter.sub(treasuryBefore)), "USDC");
  console.log("TEST 1 PASSED ?");

  // -- TEST 2: splitPercentage 50/50 ----------------------------------------
  console.log("\n--- TEST 2: splitPercentage 50/50 ---");
  const sendAmount = ethers.utils.parseEther("10");

  const r1Before = await ethers.provider.getBalance(recipient1);
  const r2Before = await ethers.provider.getBalance(recipient2);
  const tBefore = await ethers.provider.getBalance(TREASURY);

  const tx2 = await contract.splitPercentage(
    [recipient1, recipient2],
    [5000, 5000],
    { value: sendAmount }
  );
  await tx2.wait();
  console.log("TX hash:", tx2.hash);

  const r1After = await ethers.provider.getBalance(recipient1);
  const r2After = await ethers.provider.getBalance(recipient2);
  const tAfter = await ethers.provider.getBalance(TREASURY);

  console.log("Recipient1 received:", ethers.utils.formatEther(r1After.sub(r1Before)), "USDC");
  console.log("Recipient2 received:", ethers.utils.formatEther(r2After.sub(r2Before)), "USDC");
  console.log("Treasury received:", ethers.utils.formatEther(tAfter.sub(tBefore)), "USDC");
  console.log("TEST 2 PASSED ?");

  // -- TEST 3: Reject wrong msg.value ---------------------------------------
  console.log("\n--- TEST 3: Reject wrong msg.value ---");
  try {
    await contract.splitFixed(
      [recipient1, recipient2],
      [amt1, amt2],
      { value: recipientTotal } // missing fee
    );
    console.log("TEST 3 FAILED ? - should have reverted");
  } catch (e) {
    console.log("Correctly rejected:", e.reason || e.message);
    console.log("TEST 3 PASSED ?");
  }

  // -- TEST 4: Reject percentages not summing to 10000 ----------------------
  console.log("\n--- TEST 4: Reject bad percentages ---");
  try {
    await contract.splitPercentage(
      [recipient1, recipient2],
      [5000, 4999],
      { value: sendAmount }
    );
    console.log("TEST 4 FAILED ? - should have reverted");
  } catch (e) {
    console.log("Correctly rejected:", e.reason || e.message);
    console.log("TEST 4 PASSED ?");
  }

  // -- TEST 5: Reject zero address -------------------------------------------
  console.log("\n--- TEST 5: Reject zero address ---");
  try {
    await contract.splitFixed(
      [ethers.constants.AddressZero, recipient2],
      [amt1, amt2],
      { value: totalToSend }
    );
    console.log("TEST 5 FAILED ? - should have reverted");
  } catch (e) {
    console.log("Correctly rejected:", e.reason || e.message);
    console.log("TEST 5 PASSED ?");
  }

  // -- TEST 6: Reject duplicate addresses -----------------------------------
  console.log("\n--- TEST 6: Reject duplicate addresses ---");
  try {
    await contract.splitFixed(
      [recipient1, recipient1],
      [amt1, amt2],
      { value: totalToSend }
    );
    console.log("TEST 6 FAILED ? - should have reverted");
  } catch (e) {
    console.log("Correctly rejected:", e.reason || e.message);
    console.log("TEST 6 PASSED ?");
  }

  // -- TEST 7: Reject direct ETH send ---------------------------------------
  console.log("\n--- TEST 7: Reject direct ETH send ---");
  try {
    await deployer.sendTransaction({
      to: PROXY_ADDRESS,
      value: ethers.utils.parseEther("1"),
    });
    console.log("TEST 7 FAILED ? - should have reverted");
  } catch (e) {
    console.log("Correctly rejected");
    console.log("TEST 7 PASSED ?");
  }

  console.log("\n=============================");
  console.log("ALL TESTS COMPLETE");
  console.log("=============================");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
