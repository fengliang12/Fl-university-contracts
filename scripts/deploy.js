const { ethers, network } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("开始部署合约...");
  console.log("当前网络:", network.name);

  // 获取部署账户
  const [deployer] = await ethers.getSigners();
  console.log("部署账户:", deployer.address);
  console.log(
    "账户余额:",
    ethers.formatEther(await deployer.provider.getBalance(deployer.address)),
    "ETH"
  );

  // 读取钱包配置
  const configPath = path.join(process.cwd(), "config", "wallets.json");
  if (!fs.existsSync(configPath)) {
    throw new Error("钱包配置文件不存在: " + configPath);
  }

  const walletConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
  const networkConfig = walletConfig[network.name];

  if (!networkConfig) {
    throw new Error(`网络 ${network.name} 的钱包配置不存在`);
  }

  console.log("使用钱包配置:");
  console.log("- 团队钱包:", networkConfig.teamWallet);
  console.log("- 投资人钱包:", networkConfig.investorWallet);
  console.log("- 空投钱包:", networkConfig.airdropWallet);
  console.log("- 流动性钱包:", networkConfig.liquidityWallet);
  console.log("- 课程奖励钱包:", networkConfig.courseRewardWallet);

  // 部署 YDToken 合约
  console.log("\n正在部署 YDToken 合约...");
  const YDToken = await ethers.getContractFactory("YDToken");
  const ydToken = await YDToken.deploy(
    networkConfig.teamWallet,
    networkConfig.investorWallet,
    networkConfig.airdropWallet,
    networkConfig.liquidityWallet,
    networkConfig.courseRewardWallet
  );

  await ydToken.waitForDeployment();
  const ydTokenAddress = await ydToken.getAddress();
  console.log("YDToken 合约部署到:", ydTokenAddress);

  // 部署 Course 合约
  console.log("\n正在部署 Course 合约...");
  const Course = await ethers.getContractFactory("Course");
  const course = await Course.deploy(ydTokenAddress);

  await course.waitForDeployment();
  const courseAddress = await course.getAddress();
  console.log("Course 合约部署到:", courseAddress);

  // 部署 ETHYDExchange 合约
  console.log("\n正在部署 ETHYDExchange 合约...");
  const ETHYDExchange = await ethers.getContractFactory("ETHYDExchange");
  const exchange = await ETHYDExchange.deploy(ydTokenAddress);

  await exchange.waitForDeployment();
  const exchangeAddress = await exchange.getAddress();
  console.log("ETHYDExchange 合约部署到:", exchangeAddress);

  // 设置 Course 合约权限
  console.log("\n正在设置 Course 合约权限...");
  const setCourseContractTx = await ydToken.setCourseContract(courseAddress);
  await setCourseContractTx.wait();
  console.log("Course 合约权限设置完成");

  // 保存部署信息
  const deploymentInfo = {
    network: network.name,
    deployer: deployer.address,
    timestamp: new Date().toISOString(),
    contracts: {
      YDToken: ydTokenAddress,
      Course: courseAddress,
      ETHYDExchange: exchangeAddress,
    },
    wallets: networkConfig,
  };

  const deploymentPath = path.join(
    process.cwd(),
    "deployments",
    `${network.name}.json`
  );
  fs.mkdirSync(path.dirname(deploymentPath), { recursive: true });
  fs.writeFileSync(deploymentPath, JSON.stringify(deploymentInfo, null, 2));
  console.log("\n部署信息已保存到:", deploymentPath);

  console.log("\n🎉 部署完成!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
