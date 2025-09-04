const { ethers, network } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("开始部署Course合约...");
  console.log("当前网络:", network.name);

  // 获取部署账户
  const [deployer] = await ethers.getSigners();
  console.log("部署账户:", deployer.address);
  console.log(
    "账户余额:",
    ethers.formatEther(await deployer.provider.getBalance(deployer.address)),
    "ETH"
  );

  // 检查是否有现有的部署信息来获取YDToken地址
  const deploymentPath = path.join(
    process.cwd(),
    "deployments",
    `${network.name}.json`
  );
  
  let ydTokenAddress;
  if (fs.existsSync(deploymentPath)) {
    const existingDeployment = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));
    ydTokenAddress = existingDeployment.contracts?.YDToken;
    console.log("使用现有的YDToken地址:", ydTokenAddress);
  }
  
  if (!ydTokenAddress) {
    throw new Error("未找到YDToken合约地址，请先部署YDToken合约或提供YDToken地址");
  }

  // 部署 Course 合约
  console.log("\n正在部署 Course 合约...");
  const Course = await ethers.getContractFactory("Course");
  const course = await Course.deploy(ydTokenAddress);

  await course.waitForDeployment();
  const courseAddress = await course.getAddress();
  console.log("Course 合约部署到:", courseAddress);

  // 更新部署信息
  let deploymentInfo;
  if (fs.existsSync(deploymentPath)) {
    deploymentInfo = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));
  } else {
    deploymentInfo = {
      network: network.name,
      deployer: deployer.address,
      timestamp: new Date().toISOString(),
      contracts: {},
    };
  }

  // 更新Course合约地址和时间戳
  deploymentInfo.contracts.Course = courseAddress;
  deploymentInfo.timestamp = new Date().toISOString();
  deploymentInfo.deployer = deployer.address;

  // 保存更新的部署信息
  fs.mkdirSync(path.dirname(deploymentPath), { recursive: true });
  fs.writeFileSync(deploymentPath, JSON.stringify(deploymentInfo, null, 2));
  console.log("\n部署信息已保存到:", deploymentPath);

  console.log("\n🎉 Course合约部署完成!");
  console.log("Course合约地址:", courseAddress);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });