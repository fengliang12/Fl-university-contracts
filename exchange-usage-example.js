const { ethers } = require("hardhat");

// 使用示例：如何与ETH/YD兑换合约交互
async function main() {
    console.log("ETH/YD兑换合约使用示例");
    console.log("========================\n");
    
    // 获取签名者
    const [owner, user1, user2] = await ethers.getSigners();
    
    // 合约地址（需要替换为实际部署的地址）
    const EXCHANGE_ADDRESS = "0x..."; // 替换为实际的Exchange合约地址
    const YD_TOKEN_ADDRESS = "0x..."; // 替换为实际的YD Token合约地址
    
    if (EXCHANGE_ADDRESS === "0x..." || YD_TOKEN_ADDRESS === "0x...") {
        console.log("⚠️  请先设置合约地址");
        return;
    }
    
    // 获取合约实例
    const exchange = await ethers.getContractAt("ETHYDExchange", EXCHANGE_ADDRESS);
    const ydToken = await ethers.getContractAt("IERC20", YD_TOKEN_ADDRESS);
    
    console.log("📋 合约信息:");
    console.log("Exchange地址:", exchange.address);
    console.log("YD Token地址:", await exchange.ydToken());
    
    // 1. 查看当前储备量
    console.log("\n💰 当前流动性池状态:");
    const [ethReserve, ydReserve, totalLiquidity] = await exchange.getReserves();
    console.log("ETH储备量:", ethers.utils.formatEther(ethReserve), "ETH");
    console.log("YD储备量:", ethers.utils.formatUnits(ydReserve, 18), "YD");
    console.log("总流动性:", ethers.utils.formatUnits(totalLiquidity, 18), "LP");
    
    if (ethReserve.gt(0)) {
        const rate = await exchange.getCurrentRate();
        console.log("当前汇率:", ethers.utils.formatUnits(rate, 18), "YD/ETH");
    }
    
    // 2. 添加流动性示例
    console.log("\n🏊 添加流动性示例:");
    const ethAmount = ethers.utils.parseEther("1.0"); // 1 ETH
    const ydAmount = ethers.utils.parseUnits("1000", 18); // 1000 YD
    
    console.log("准备添加:", ethers.utils.formatEther(ethAmount), "ETH +", ethers.utils.formatUnits(ydAmount, 18), "YD");
    
    // 检查YD余额和授权
    const userYDBalance = await ydToken.balanceOf(owner.address);
    console.log("用户YD余额:", ethers.utils.formatUnits(userYDBalance, 18), "YD");
    
    if (userYDBalance.gte(ydAmount)) {
        // 授权Exchange合约使用YD代币
        console.log("正在授权YD代币...");
        const approveTx = await ydToken.approve(exchange.address, ydAmount);
        await approveTx.wait();
        console.log("✅ YD代币授权成功");
        
        // 添加流动性
        console.log("正在添加流动性...");
        const addLiquidityTx = await exchange.addLiquidity(ydAmount, {
            value: ethAmount
        });
        const receipt = await addLiquidityTx.wait();
        console.log("✅ 流动性添加成功，交易哈希:", receipt.transactionHash);
    } else {
        console.log("⚠️  YD余额不足，跳过添加流动性");
    }
    
    // 3. ETH兑换YD示例
    console.log("\n🔄 ETH兑换YD示例:");
    const ethToSwap = ethers.utils.parseEther("0.1"); // 0.1 ETH
    
    if (ethReserve.gt(0) && ydReserve.gt(0)) {
        // 获取预估输出
        const estimatedYD = await exchange.getETHToYDOutputAmount(ethToSwap);
        console.log("输入:", ethers.utils.formatEther(ethToSwap), "ETH");
        console.log("预估输出:", ethers.utils.formatUnits(estimatedYD, 18), "YD");
        
        // 设置滑点保护（5%滑点）
        const minYDOut = estimatedYD.mul(95).div(100);
        console.log("最小输出:", ethers.utils.formatUnits(minYDOut, 18), "YD");
        
        // 执行兑换
        console.log("正在执行ETH->YD兑换...");
        const swapTx = await exchange.connect(user1).swapETHForYD(minYDOut, {
            value: ethToSwap
        });
        const swapReceipt = await swapTx.wait();
        console.log("✅ 兑换成功，交易哈希:", swapReceipt.transactionHash);
    } else {
        console.log("⚠️  流动性池为空，无法进行兑换");
    }
    
    // 4. YD兑换ETH示例
    console.log("\n🔄 YD兑换ETH示例:");
    const ydToSwap = ethers.utils.parseUnits("100", 18); // 100 YD
    
    const user1YDBalance = await ydToken.balanceOf(user1.address);
    if (user1YDBalance.gte(ydToSwap) && ethReserve.gt(0) && ydReserve.gt(0)) {
        // 获取预估输出
        const estimatedETH = await exchange.getYDToETHOutputAmount(ydToSwap);
        console.log("输入:", ethers.utils.formatUnits(ydToSwap, 18), "YD");
        console.log("预估输出:", ethers.utils.formatEther(estimatedETH), "ETH");
        
        // 授权
        console.log("正在授权YD代币...");
        const approveYDTx = await ydToken.connect(user1).approve(exchange.address, ydToSwap);
        await approveYDTx.wait();
        
        // 设置滑点保护
        const minETHOut = estimatedETH.mul(95).div(100);
        
        // 执行兑换
        console.log("正在执行YD->ETH兑换...");
        const swapYDTx = await exchange.connect(user1).swapYDForETH(ydToSwap, minETHOut);
        const swapYDReceipt = await swapYDTx.wait();
        console.log("✅ 兑换成功，交易哈希:", swapYDReceipt.transactionHash);
    } else {
        console.log("⚠️  YD余额不足或流动性池为空，无法进行兑换");
    }
    
    // 5. 查看最终状态
    console.log("\n📊 最终流动性池状态:");
    const [finalEthReserve, finalYdReserve, finalTotalLiquidity] = await exchange.getReserves();
    console.log("ETH储备量:", ethers.utils.formatEther(finalEthReserve), "ETH");
    console.log("YD储备量:", ethers.utils.formatUnits(finalYdReserve, 18), "YD");
    console.log("总流动性:", ethers.utils.formatUnits(finalTotalLiquidity, 18), "LP");
    
    if (finalEthReserve.gt(0)) {
        const finalRate = await exchange.getCurrentRate();
        console.log("当前汇率:", ethers.utils.formatUnits(finalRate, 18), "YD/ETH");
    }
    
    console.log("\n🎉 示例执行完成!");
}

// 错误处理
main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("❌ 执行失败:", error);
        process.exit(1);
    });