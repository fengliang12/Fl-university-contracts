const { ethers } = require("hardhat");

async function main() {
    console.log("开始部署ETH/YD兑换合约...");
    
    // 获取部署账户
    const [deployer] = await ethers.getSigners();
    console.log("部署账户:", deployer.address);
    const balance = await ethers.provider.getBalance(deployer.address);
    console.log("账户余额:", ethers.formatEther(balance), "ETH");
    
    // 使用Sepolia网络上已部署的YD Token地址
    const YD_TOKEN_ADDRESS = "0x550b35496Edb51Ccf230b41b82f98A556cF28771"; // Sepolia网络YD Token地址
    
    console.log("使用YD Token地址:", YD_TOKEN_ADDRESS);
    
    // 部署ETH/YD兑换合约
    console.log("\n正在部署ETHYDExchange合约...");
    const ETHYDExchange = await ethers.getContractFactory("ETHYDExchange");
    const exchange = await ETHYDExchange.deploy(YD_TOKEN_ADDRESS);
    await exchange.waitForDeployment();
    
    console.log("✅ ETHYDExchange合约部署成功!");
    console.log("合约地址:", await exchange.getAddress());
    console.log("YD Token地址:", YD_TOKEN_ADDRESS);
    
    // 验证合约部署
    console.log("\n验证合约部署...");
    const ydTokenAddress = await exchange.ydToken();
    const owner = await exchange.owner();
    
    console.log("合约中的YD Token地址:", ydTokenAddress);
    console.log("合约所有者:", owner);
    console.log("手续费率:", await exchange.FEE_RATE(), "/", await exchange.FEE_DENOMINATOR());
    
    // 保存部署信息
    const exchangeAddress = await exchange.getAddress();
    const deploymentInfo = {
        network: network.name,
        exchangeAddress: exchangeAddress,
        ydTokenAddress: YD_TOKEN_ADDRESS,
        deployer: deployer.address,
        blockNumber: await ethers.provider.getBlockNumber(),
        timestamp: new Date().toISOString()
    };
    
    console.log("\n📋 部署信息:");
    console.log(JSON.stringify(deploymentInfo, null, 2));
    
    // 如果是测试网，可以进行一些初始化操作
    if (network.name === "sepolia" || network.name === "goerli") {
        console.log("\n🔧 测试网环境，可以进行初始化操作...");
        console.log("提示: 可以调用以下函数进行测试:");
        console.log("1. addLiquidity() - 添加初始流动性");
        console.log("2. swapETHForYD() - ETH兑换YD");
        console.log("3. swapYDForETH() - YD兑换ETH");
    }
    
    console.log("\n🎉 部署完成!");
}

// 错误处理
main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("❌ 部署失败:", error);
        process.exit(1);
    });