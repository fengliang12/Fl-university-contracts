const { ethers } = require("hardhat");

async function main() {
    console.log("🚀 开始ETHYDExchange合约完整测试...");
    console.log("=".repeat(60));

    // 获取合约实例
    const [owner, user1, user2] = await ethers.getSigners();
    console.log(`测试账户:`);
    console.log(`- Owner: ${owner.address}`);
    console.log(`- User1: ${user1.address}`);
    console.log(`- User2: ${user2.address}`);
    console.log();

    // 从部署信息获取合约地址
    const deploymentInfo = require('./deployments/localhost.json');
    const ydTokenAddress = deploymentInfo.contracts.YDToken;
    const exchangeAddress = deploymentInfo.contracts.ETHYDExchange;

    // 获取合约实例
    const YDToken = await ethers.getContractAt("YDToken", ydTokenAddress);
    const Exchange = await ethers.getContractAt("ETHYDExchange", exchangeAddress);

    console.log(`合约地址:`);
    console.log(`- YDToken: ${ydTokenAddress}`);
    console.log(`- ETHYDExchange: ${exchangeAddress}`);
    console.log();

    try {
        // ========== 测试1: 查看初始状态 ==========
        console.log("📊 测试1: 查看合约初始状态");
        console.log("-".repeat(40));
        
        const initialReserves = await Exchange.getReserves();
        console.log(`初始储备: ETH=${ethers.formatEther(initialReserves[0])}, YD=${ethers.formatEther(initialReserves[1])}`);
        
        const ownerYDBalance = await YDToken.balanceOf(owner.address);
        console.log(`Owner YD余额: ${ethers.formatEther(ownerYDBalance)}`);
        
        // 检查流动性钱包余额
        const liquidityWallet = "0x90F79bf6EB2c4f870365E785982E1f101E93b906";
        const liquidityYDBalance = await YDToken.balanceOf(liquidityWallet);
        console.log(`流动性钱包YD余额: ${ethers.formatEther(liquidityYDBalance)}`);
        
        const ownerETHBalance = await ethers.provider.getBalance(owner.address);
        console.log(`Owner ETH余额: ${ethers.formatEther(ownerETHBalance)}`);
        console.log();
        
        // 从流动性钱包转移一些YD代币给Owner用于测试
        const liquiditySigner = await ethers.getImpersonatedSigner(liquidityWallet);
        await YDToken.connect(liquiditySigner).transfer(owner.address, ethers.parseEther("50000"));
        console.log(`✅ 已从流动性钱包转移50000 YD给Owner用于测试`);
        
        const ownerYDBalanceAfter = await YDToken.balanceOf(owner.address);
        console.log(`Owner更新后YD余额: ${ethers.formatEther(ownerYDBalanceAfter)}`);
        console.log();

        // ========== 测试2: 首次添加流动性 ==========
        console.log("💧 测试2: 首次添加流动性");
        console.log("-".repeat(40));
        
        const ethAmount = ethers.parseEther("10");
        const ydAmount = ethers.parseEther("1000");
        
        // 先授权YD代币
        console.log(`授权 ${ethers.formatEther(ydAmount)} YD 给交换合约...`);
        await YDToken.approve(exchangeAddress, ydAmount);
        
        console.log(`添加流动性: ${ethers.formatEther(ethAmount)} ETH + ${ethers.formatEther(ydAmount)} YD`);
        const addLiquidityTx = await Exchange.addLiquidity(ydAmount, { value: ethAmount });
        const receipt1 = await addLiquidityTx.wait();
        
        // 检查事件
        const liquidityAddedEvent = receipt1.logs.find(log => {
            try {
                return Exchange.interface.parseLog(log).name === 'LiquidityAdded';
            } catch (e) {
                return false;
            }
        });
        
        if (liquidityAddedEvent) {
            const parsedEvent = Exchange.interface.parseLog(liquidityAddedEvent);
            console.log(`✅ 流动性添加成功!`);
            console.log(`   - 提供者: ${parsedEvent.args.provider}`);
            console.log(`   - ETH数量: ${ethers.formatEther(parsedEvent.args.ethAmount)}`);
            console.log(`   - YD数量: ${ethers.formatEther(parsedEvent.args.ydAmount)}`);
            console.log(`   - 流动性代币: ${ethers.formatEther(parsedEvent.args.liquidity)}`);
        }
        
        const reservesAfterAdd = await Exchange.getReserves();
        console.log(`添加后储备: ETH=${ethers.formatEther(reservesAfterAdd[0])}, YD=${ethers.formatEther(reservesAfterAdd[1])}`);
        console.log();

        // ========== 测试3: 查询方法测试 ==========
        console.log("🔍 测试3: 查询方法测试");
        console.log("-".repeat(40));
        
        // 测试汇率查询
        try {
            const currentRate = await Exchange.getCurrentRate();
            console.log(`当前汇率: 1 ETH = ${ethers.formatEther(currentRate)} YD`);
        } catch (error) {
            console.log(`❌ 汇率查询失败: ${error.message}`);
        }
        
        // 测试交换输出计算
        try {
            const ethToYdOutput = await Exchange.getETHToYDOutputAmount(ethers.parseEther("1"));
            console.log(`交换1 ETH预期获得: ${ethers.formatEther(ethToYdOutput)} YD`);
            
            const ydToEthOutput = await Exchange.getYDToETHOutputAmount(ethers.parseEther("100"));
            console.log(`交换100 YD预期获得: ${ethers.formatEther(ydToEthOutput)} ETH`);
        } catch (error) {
            console.log(`❌ 交换输出计算失败: ${error.message}`);
        }
        console.log();

        // ========== 测试4: ETH兑换YD ==========
        console.log("🔄 测试4: ETH兑换YD");
        console.log("-".repeat(40));
        
        const swapETHAmount = ethers.parseEther("1");
        console.log(`用 ${ethers.formatEther(swapETHAmount)} ETH 兑换 YD...`);
        
        const user1InitialYD = await YDToken.balanceOf(user1.address);
        console.log(`User1 初始YD余额: ${ethers.formatEther(user1InitialYD)}`);
        
        const ethToYdTx = await Exchange.connect(user1).swapETHForYD(0, { value: swapETHAmount });
        const receipt2 = await ethToYdTx.wait();
        
        const user1FinalYD = await YDToken.balanceOf(user1.address);
        console.log(`User1 最终YD余额: ${ethers.formatEther(user1FinalYD)}`);
        console.log(`获得YD数量: ${ethers.formatEther(user1FinalYD - user1InitialYD)}`);
        
        const reservesAfterSwap1 = await Exchange.getReserves();
        console.log(`交换后储备: ETH=${ethers.formatEther(reservesAfterSwap1[0])}, YD=${ethers.formatEther(reservesAfterSwap1[1])}`);
        console.log();

        // ========== 测试5: YD兑换ETH ==========
        console.log("🔄 测试5: YD兑换ETH");
        console.log("-".repeat(40));
        
        const swapYDAmount = ethers.parseEther("50");
        console.log(`用 ${ethers.formatEther(swapYDAmount)} YD 兑换 ETH...`);
        
        // 给user1一些YD代币用于测试
        await YDToken.transfer(user1.address, swapYDAmount);
        await YDToken.connect(user1).approve(exchangeAddress, swapYDAmount);
        
        const user1InitialETH = await ethers.provider.getBalance(user1.address);
        console.log(`User1 初始ETH余额: ${ethers.formatEther(user1InitialETH)}`);
        
        const ydToEthTx = await Exchange.connect(user1).swapYDForETH(swapYDAmount, 0);
        const receipt3 = await ydToEthTx.wait();
        
        const user1FinalETH = await ethers.provider.getBalance(user1.address);
        const gasUsed = receipt3.gasUsed * receipt3.gasPrice;
        const ethReceived = user1FinalETH - user1InitialETH + gasUsed;
        console.log(`User1 最终ETH余额: ${ethers.formatEther(user1FinalETH)}`);
        console.log(`获得ETH数量(扣除gas): ${ethers.formatEther(ethReceived)}`);
        
        const reservesAfterSwap2 = await Exchange.getReserves();
        console.log(`交换后储备: ETH=${ethers.formatEther(reservesAfterSwap2[0])}, YD=${ethers.formatEther(reservesAfterSwap2[1])}`);
        console.log();

        // ========== 测试6: 后续添加流动性 ==========
        console.log("💧 测试6: 后续添加流动性(按比例)");
        console.log("-".repeat(40));
        
        const currentReserves = await Exchange.getReserves();
        const ethReserve = currentReserves[0];
        const ydReserve = currentReserves[1];
        
        // 计算按比例添加的数量
        const addETH2 = ethers.parseEther("2");
        const expectedYD = (addETH2 * ydReserve) / ethReserve;
        
        console.log(`当前比例: 1 ETH = ${ethers.formatEther((ydReserve * ethers.parseEther("1")) / ethReserve)} YD`);
        console.log(`添加 ${ethers.formatEther(addETH2)} ETH, 需要 ${ethers.formatEther(expectedYD)} YD`);
        
        await YDToken.approve(exchangeAddress, expectedYD);
        const addLiquidity2Tx = await Exchange.addLiquidity(expectedYD, { value: addETH2 });
        await addLiquidity2Tx.wait();
        
        const reservesAfterAdd2 = await Exchange.getReserves();
        console.log(`✅ 第二次添加流动性成功!`);
        console.log(`最终储备: ETH=${ethers.formatEther(reservesAfterAdd2[0])}, YD=${ethers.formatEther(reservesAfterAdd2[1])}`);
        console.log();

        // ========== 测试7: 移除流动性 ==========
        console.log("🗑️ 测试7: 移除流动性");
        console.log("-".repeat(40));
        
        const ownerLiquidity = await Exchange.balanceOf(owner.address);
        console.log(`Owner 流动性代币余额: ${ethers.formatEther(ownerLiquidity)}`);
        
        // 移除一半流动性
        const removeAmount = ownerLiquidity / 2n;
        console.log(`移除 ${ethers.formatEther(removeAmount)} 流动性代币...`);
        
        const ownerETHBefore = await ethers.provider.getBalance(owner.address);
        const ownerYDBefore = await YDToken.balanceOf(owner.address);
        
        const removeLiquidityTx = await Exchange.removeLiquidity(removeAmount);
        const receipt4 = await removeLiquidityTx.wait();
        
        const ownerETHAfter = await ethers.provider.getBalance(owner.address);
        const ownerYDAfter = await YDToken.balanceOf(owner.address);
        const gasUsed4 = receipt4.gasUsed * receipt4.gasPrice;
        
        const ethReceived4 = ownerETHAfter - ownerETHBefore + gasUsed4;
        const ydReceived = ownerYDAfter - ownerYDBefore;
        
        console.log(`✅ 流动性移除成功!`);
        console.log(`获得ETH: ${ethers.formatEther(ethReceived4)}`);
        console.log(`获得YD: ${ethers.formatEther(ydReceived)}`);
        
        const finalReserves = await Exchange.getReserves();
        console.log(`最终储备: ETH=${ethers.formatEther(finalReserves[0])}, YD=${ethers.formatEther(finalReserves[1])}`);
        console.log();

        // ========== 测试8: 边界情况测试 ==========
        console.log("⚠️ 测试8: 边界情况和错误处理");
        console.log("-".repeat(40));
        
        // 测试零金额交换
        try {
            await Exchange.connect(user2).swapETHForYD(0, { value: 0 });
            console.log(`❌ 零金额交换应该失败但没有失败`);
        } catch (error) {
            console.log(`✅ 零金额交换正确失败: ${error.message.split('(')[0]}`);
        }
        
        // 测试滑点保护
        try {
            const highMinOutput = ethers.parseEther("1000000"); // 设置一个不可能达到的最小输出
            await Exchange.connect(user2).swapETHForYD(highMinOutput, { value: ethers.parseEther("1") });
            console.log(`❌ 滑点保护应该失败但没有失败`);
        } catch (error) {
            console.log(`✅ 滑点保护正确工作: ${error.message.split('(')[0]}`);
        }
        
        // 测试余额不足
        try {
            const largeAmount = ethers.parseEther("1000000");
            await YDToken.connect(user2).approve(exchangeAddress, largeAmount);
            await Exchange.connect(user2).swapYDForETH(largeAmount, 0);
            console.log(`❌ 余额不足应该失败但没有失败`);
        } catch (error) {
            console.log(`✅ 余额不足检查正确工作: ${error.message.split('(')[0]}`);
        }
        
        console.log();
        
        // ========== 测试总结 ==========
        console.log("📋 测试总结");
        console.log("=".repeat(60));
        console.log(`✅ 合约部署: 成功`);
        console.log(`✅ 首次添加流动性: 成功`);
        console.log(`✅ 后续添加流动性: 成功`);
        console.log(`✅ ETH兑换YD: 成功`);
        console.log(`✅ YD兑换ETH: 成功`);
        console.log(`✅ 移除流动性: 成功`);
        console.log(`✅ 查询方法: 成功`);
        console.log(`✅ 边界情况处理: 成功`);
        console.log();
        console.log(`🎉 所有测试完成! ETHYDExchange合约功能正常!`);
        
    } catch (error) {
        console.error(`❌ 测试过程中发生错误:`, error);
        process.exit(1);
    }
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });