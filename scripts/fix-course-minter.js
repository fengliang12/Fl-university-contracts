const { ethers, network } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("开始修复Course合约minter权限...");
  console.log("当前网络:", network.name);

  // 获取部署账户
  const [deployer] = await ethers.getSigners();
  console.log("部署账户:", deployer.address);
  console.log(
    "账户余额:",
    ethers.formatEther(await deployer.provider.getBalance(deployer.address)),
    "ETH"
  );

  // 读取部署信息
  const deploymentPath = path.join(
    process.cwd(),
    "deployments",
    `${network.name}.json`
  );
  
  if (!fs.existsSync(deploymentPath)) {
    throw new Error("未找到部署信息文件");
  }

  const deploymentInfo = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));
  const ydTokenAddress = deploymentInfo.contracts?.YDToken;
  const courseAddress = deploymentInfo.contracts?.Course;
  
  if (!ydTokenAddress) {
    throw new Error("未找到YDToken合约地址");
  }
  
  if (!courseAddress) {
    throw new Error("未找到Course合约地址");
  }

  console.log("YDToken地址:", ydTokenAddress);
  console.log("Course地址:", courseAddress);

  // 连接到YDToken合约
  const YDToken = await ethers.getContractFactory("YDToken");
  const ydToken = YDToken.attach(ydTokenAddress);

  // 检查Course合约是否已经是minter
  const isMinter = await ydToken.minters(courseAddress);
  console.log("Course合约是否为minter:", isMinter);

  if (!isMinter) {
    console.log("\n正在添加Course合约为minter...");
    const tx = await ydToken.addMinter(courseAddress);
    await tx.wait();
    console.log("✅ Course合约已成功添加为minter");
    console.log("交易哈希:", tx.hash);
  } else {
    console.log("✅ Course合约已经是minter，无需修复");
  }

  // 验证修复结果
  const isNowMinter = await ydToken.minters(courseAddress);
  console.log("\n验证结果 - Course合约是否为minter:", isNowMinter);

  console.log("\n🎉 Course合约minter权限修复完成!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });