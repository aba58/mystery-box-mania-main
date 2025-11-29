const { ethers } = require("hardhat");

async function main() {
  const BlindBox = await ethers.getContractFactory("BlindBox");
  const contract = await BlindBox.deploy();
  await contract.deployed();

  console.log(`BlindBox deployed to: ${contract.address}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

