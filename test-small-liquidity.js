const { ethers } = require("hardhat");

async function main() {
    console.log("🧪 测试小额流动性添加 (0.01 ETH + 1000 YD)");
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
    
    // 如果池子为空，先添加初始流动性
    if (reservesBefore[0] == 0n && reservesBefore[1] == 0n) {
        console.log(`\n🏊 池子为空，先添加初始流动性...`);
        
        // 从流动性钱包获取YD代币
        const liquidityWallet = "0x90F79bf6EB2c4f870365E785982E1f101E93b906";
        const liquiditySigner = await ethers.getImpersonatedSigner(liquidityWallet);
        await YDToken.connect(liquiditySigner).transfer(owner.address, ethers.parseEther("50000"));
        
        // 批准代币转移
        await YDToken.approve(exchangeAddress, ethers.parseEther("10000"));
        
        // 添加初始流动性 (10 ETH + 1000 YD)
        const initialTx = await Exchange.addLiquidity(ethers.parseEther("1000"), { value: ethers.parseEther("10") });
        await initialTx.wait();
        
        const reservesAfterInitial = await Exchange.getReserves();
        console.log(`初始流动性添加后:`);
        console.log(`ETH储备: ${ethers.formatEther(reservesAfterInitial[0])}`);
        console.log(`YD储备: ${ethers.formatEther(reservesAfterInitial[1])}`);
        console.log(`当前汇率: 1 ETH = ${ethers.formatEther(reservesAfterInitial[1] * 10n**18n / reservesAfterInitial[0])} YD`);
    }
    
    // 检查Owner的余额
    const ownerETH = await ethers.provider.getBalance(owner.address);
    const ownerYD = await YDToken.balanceOf(owner.address);
    console.log(`\nOwner当前余额:`);
    console.log(`ETH: ${ethers.formatEther(ownerETH)}`);
    console.log(`YD: ${ethers.formatEther(ownerYD)}`);
    
    // 测试添加小额流动性
    const testETH = ethers.parseEther("0.01");
    const testYD = ethers.parseEther("1000");
    
    console.log(`\n🧪 尝试添加流动性: ${ethers.formatEther(testETH)} ETH + ${ethers.formatEther(testYD)} YD`);
    
    // 获取当前储备用于计算期望比例
    const currentReserves = await Exchange.getReserves();
    if (currentReserves[0] > 0n && currentReserves[1] > 0n) {
        const currentRate = currentReserves[1] * 10n**18n / currentReserves[0];
        const expectedYD = testETH * currentRate / 10n**18n;
        console.log(`当前汇率: 1 ETH = ${ethers.formatEther(currentRate)} YD`);
        console.log(`按当前比例，0.01 ETH 应该配 ${ethers.formatEther(expectedYD)} YD`);
        console.log(`实际提供: ${ethers.formatEther(testYD)} YD`);
        console.log(`比例差异: ${testYD > expectedYD ? '提供过多' : '提供不足'} ${ethers.formatEther(testYD > expectedYD ? testYD - expectedYD : expectedYD - testYD)} YD`);
    }
    
    try {
        // 批准YD代币转移
        await YDToken.approve(exchangeAddress, testYD);
        
        // 尝试添加流动性
        const addLiquidityTx = await Exchange.addLiquidity(testYD, { value: testETH });
        const receipt = await addLiquidityTx.wait();
        
        console.log(`\n✅ 流动性添加成功! Gas使用: ${receipt.gasUsed}`);
        
        // 检查添加后的状态
        const reservesAfter = await Exchange.getReserves();
        console.log(`\n添加后储备状态:`);
        console.log(`ETH储备: ${ethers.formatEther(reservesAfter[0])}`);
        console.log(`YD储备: ${ethers.formatEther(reservesAfter[1])}`);
        console.log(`总流动性代币: ${ethers.formatEther(reservesAfter[2])}`);
        
        // 计算实际添加的数量
        const addedETH = reservesAfter[0] - currentReserves[0];
        const addedYD = reservesAfter[1] - currentReserves[1];
        console.log(`\n实际添加数量:`);
        console.log(`ETH: ${ethers.formatEther(addedETH)}`);
        console.log(`YD: ${ethers.formatEther(addedYD)}`);
        
        // 检查是否有退还
        const finalOwnerETH = await ethers.provider.getBalance(owner.address);
        const finalOwnerYD = await YDToken.balanceOf(owner.address);
        console.log(`\n最终余额:`);
        console.log(`ETH: ${ethers.formatEther(finalOwnerETH)}`);
        console.log(`YD: ${ethers.formatEther(finalOwnerYD)}`);
        
        if (addedYD < testYD) {
            const refundedYD = testYD - addedYD;
            console.log(`\n💰 YD代币退还: ${ethers.formatEther(refundedYD)}`);
        }
        
    } catch (error) {
        console.log(`\n❌ 流动性添加失败: ${error.message}`);
        
        // 分析失败原因
        if (error.message.includes('Insufficient')) {
            console.log(`💡 失败原因: 余额不足或授权不足`);
        } else if (error.message.includes('ratio')) {
            console.log(`💡 失败原因: 比例不匹配`);
        } else {
            console.log(`💡 其他错误，请检查合约逻辑`);
        }
    }
    
    console.log(`\n🎯 测试完成!`);
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});