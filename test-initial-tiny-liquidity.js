const { ethers } = require("hardhat");

async function main() {
    console.log("🧪 测试初始流动性添加 (0.01 ETH + 10 YD)");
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
    console.log(`测试账户: ${owner.address}`);
    
    // 检查当前储备状态
    const reservesBefore = await Exchange.getReserves();
    console.log(`\n当前储备状态:`);
    console.log(`ETH储备: ${ethers.formatEther(reservesBefore[0])}`);
    console.log(`YD储备: ${ethers.formatEther(reservesBefore[1])}`);
    console.log(`总流动性代币: ${ethers.formatEther(reservesBefore[2])}`);
    
    // 如果池子不为空，重新部署
    if (reservesBefore[0] > 0n || reservesBefore[1] > 0n) {
        console.log(`\n⚠️ 池子不为空，需要重新部署合约进行测试`);
        console.log(`请先运行: npx hardhat run scripts/deploy.js --network localhost`);
        return;
    }
    
    // 从流动性钱包获取YD代币
    console.log(`\n💰 从流动性钱包获取YD代币...`);
    const liquidityWallet = "0x90F79bf6EB2c4f870365E785982E1f101E93b906";
    const liquiditySigner = await ethers.getImpersonatedSigner(liquidityWallet);
    const liquidityBalance = await YDToken.balanceOf(liquidityWallet);
    console.log(`流动性钱包YD余额: ${ethers.formatEther(liquidityBalance)}`);
    
    // 转移10 YD到Owner账户
    await YDToken.connect(liquiditySigner).transfer(owner.address, ethers.parseEther("10"));
    
    // 检查Owner的余额
    const ownerETH = await ethers.provider.getBalance(owner.address);
    const ownerYD = await YDToken.balanceOf(owner.address);
    console.log(`\nOwner当前余额:`);
    console.log(`ETH: ${ethers.formatEther(ownerETH)}`);
    console.log(`YD: ${ethers.formatEther(ownerYD)}`);
    
    // 测试参数
    const initialETH = ethers.parseEther("0.01");
    const initialYD = ethers.parseEther("10");
    
    console.log(`\n🏊 尝试添加初始流动性: ${ethers.formatEther(initialETH)} ETH + ${ethers.formatEther(initialYD)} YD`);
    console.log(`这将建立汇率: 1 ETH = ${ethers.formatEther(initialYD * 10n**18n / initialETH)} YD`);
    
    try {
        // 批准YD代币转移
        console.log(`\n📝 批准YD代币转移...`);
        const approveTx = await YDToken.approve(exchangeAddress, initialYD);
        await approveTx.wait();
        console.log(`✅ YD代币批准成功`);
        
        // 添加初始流动性
        console.log(`\n🚀 添加初始流动性...`);
        const addLiquidityTx = await Exchange.addLiquidity(initialYD, { value: initialETH });
        const receipt = await addLiquidityTx.wait();
        
        console.log(`\n✅ 初始流动性添加成功!`);
        console.log(`Gas使用: ${receipt.gasUsed}`);
        console.log(`交易哈希: ${receipt.hash}`);
        
        // 检查添加后的状态
        const reservesAfter = await Exchange.getReserves();
        console.log(`\n📊 添加后储备状态:`);
        console.log(`ETH储备: ${ethers.formatEther(reservesAfter[0])}`);
        console.log(`YD储备: ${ethers.formatEther(reservesAfter[1])}`);
        console.log(`总流动性代币: ${ethers.formatEther(reservesAfter[2])}`);
        
        // 计算汇率
        const rate = reservesAfter[1] * 10n**18n / reservesAfter[0];
        console.log(`建立的汇率: 1 ETH = ${ethers.formatEther(rate)} YD`);
        
        // 检查Owner的流动性代币余额
        const ownerLiquidity = await Exchange.balanceOf(owner.address);
        console.log(`\n💎 Owner获得的流动性代币: ${ethers.formatEther(ownerLiquidity)}`);
        
        // 检查最小流动性锁定
        const deadBalance = await Exchange.balanceOf("0x000000000000000000000000000000000000dead");
        console.log(`🔒 锁定的最小流动性: ${ethers.formatEther(deadBalance)}`);
        
        // 最终余额
        const finalOwnerETH = await ethers.provider.getBalance(owner.address);
        const finalOwnerYD = await YDToken.balanceOf(owner.address);
        console.log(`\n💰 Owner最终余额:`);
        console.log(`ETH: ${ethers.formatEther(finalOwnerETH)}`);
        console.log(`YD: ${ethers.formatEther(finalOwnerYD)}`);
        
        console.log(`\n🎉 测试成功! 0.01 ETH + 10 YD 可以作为初始流动性!`);
        
        // 计算流动性代币价值
        const liquidityValue = ownerLiquidity * reservesAfter[0] / reservesAfter[2];
        console.log(`\n📈 流动性代币价值分析:`);
        console.log(`每个流动性代币代表: ${ethers.formatEther(liquidityValue)} ETH`);
        console.log(`流动性代币总价值: ${ethers.formatEther(ownerLiquidity * liquidityValue / 10n**18n)} ETH`);
        
    } catch (error) {
        console.log(`\n❌ 初始流动性添加失败: ${error.message}`);
        
        // 分析失败原因
        if (error.message.includes('Insufficient')) {
            console.log(`💡 失败原因: 余额不足或授权不足`);
        } else if (error.message.includes('amount')) {
            console.log(`💡 失败原因: 金额验证失败`);
        } else if (error.message.includes('MINIMUM_LIQUIDITY')) {
            console.log(`💡 失败原因: 不满足最小流动性要求`);
        } else if (error.message.includes('panic')) {
            console.log(`💡 失败原因: 数学运算错误，可能是除零或溢出`);
        } else {
            console.log(`💡 其他错误，请检查合约逻辑`);
        }
        
        console.log(`\n❌ 0.01 ETH + 10 YD 不能作为初始流动性`);
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});