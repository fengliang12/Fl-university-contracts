const { ethers } = require("hardhat");

async function main() {
    console.log("🚨 测试紧急提取功能");
    console.log("============================================================");
    
    // 获取部署信息
    const deployments = require('./deployments/localhost.json');
    const ydTokenAddress = deployments.contracts.YDToken;
    const exchangeAddress = deployments.contracts.ETHYDExchange;
    
    // 获取合约实例
    const YDToken = await ethers.getContractAt("YDToken", ydTokenAddress);
    const Exchange = await ethers.getContractAt("ETHYDExchange", exchangeAddress);
    
    // 获取账户
    const [owner] = await ethers.getSigners();
    
    console.log(`合约地址: ${exchangeAddress}`);
    console.log(`Owner地址: ${owner.address}`);
    
    // 检查当前储备
    const reservesBefore = await Exchange.getReserves();
    console.log(`\n当前储备状态:`);
    console.log(`ETH储备: ${ethers.formatEther(reservesBefore[0])}`);
    console.log(`YD储备: ${ethers.formatEther(reservesBefore[1])}`);
    console.log(`总流动性代币: ${ethers.formatEther(reservesBefore[2])}`);
    
    // 检查Owner初始余额
    const ownerETHBefore = await ethers.provider.getBalance(owner.address);
    const ownerYDBefore = await YDToken.balanceOf(owner.address);
    console.log(`\nOwner初始余额:`);
    console.log(`ETH: ${ethers.formatEther(ownerETHBefore)}`);
    console.log(`YD: ${ethers.formatEther(ownerYDBefore)}`);
    
    // 执行紧急提取
    console.log(`\n🚨 执行紧急提取...`);
    try {
        const emergencyTx = await Exchange.emergencyWithdraw();
        const receipt = await emergencyTx.wait();
        console.log(`✅ 紧急提取成功! Gas使用: ${receipt.gasUsed}`);
        
        // 检查提取后的状态
        const reservesAfter = await Exchange.getReserves();
        console.log(`\n提取后储备状态:`);
        console.log(`ETH储备: ${ethers.formatEther(reservesAfter[0])}`);
        console.log(`YD储备: ${ethers.formatEther(reservesAfter[1])}`);
        console.log(`总流动性代币: ${ethers.formatEther(reservesAfter[2])}`);
        
        // 检查Owner提取后余额
        const ownerETHAfter = await ethers.provider.getBalance(owner.address);
        const ownerYDAfter = await YDToken.balanceOf(owner.address);
        console.log(`\nOwner提取后余额:`);
        console.log(`ETH: ${ethers.formatEther(ownerETHAfter)}`);
        console.log(`YD: ${ethers.formatEther(ownerYDAfter)}`);
        
        // 计算提取的数量
        const extractedETH = ownerETHAfter - ownerETHBefore;
        const extractedYD = ownerYDAfter - ownerYDBefore;
        console.log(`\n💰 实际提取数量:`);
        console.log(`ETH: ${ethers.formatEther(extractedETH)} (扣除gas费用)`);
        console.log(`YD: ${ethers.formatEther(extractedYD)}`);
        
    } catch (error) {
        console.log(`❌ 紧急提取失败: ${error.message}`);
    }
    
    // 测试非Owner账户调用紧急提取
    console.log(`\n🔒 测试权限控制...`);
    const [, user1] = await ethers.getSigners();
    try {
        await Exchange.connect(user1).emergencyWithdraw();
        console.log(`❌ 非Owner账户应该无法调用紧急提取`);
    } catch (error) {
        console.log(`✅ 权限控制正确工作: ${error.message.split('(')[0]}`);
    }
    
    console.log(`\n🎉 紧急提取功能测试完成!`);
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});