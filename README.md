# ETH/YD 兑换合约

基于自动做市商(AMM)模型的ETH/YD代币兑换合约，实现去中心化的代币交易和流动性管理。

## 🚀 功能特性

### 核心功能
- **流动性管理**: 添加/移除流动性，获得LP代币奖励
- **代币兑换**: ETH ↔ YD 双向兑换
- **价格发现**: 基于恒定乘积公式的自动定价
- **滑点保护**: 防止价格滑点过大的保护机制
- **手续费机制**: 0.3%的交易手续费奖励流动性提供者

### 安全特性
- **重入攻击保护**: 使用OpenZeppelin的ReentrancyGuard
- **权限控制**: 基于Ownable的管理员权限
- **最小流动性锁定**: 防止流动性池被完全抽干
- **紧急提取**: 管理员紧急情况下的资金保护

## 📋 合约架构

### 主要合约
- `ETHYDExchange.sol`: 主兑换合约
- `deploy-exchange.js`: 部署脚本
- `exchange-usage-example.js`: 使用示例

### 依赖库
- OpenZeppelin Contracts v4.x
- Hardhat 开发框架

## 🔧 部署指南

### 1. 环境准备
```bash
npm install --save-dev hardhat
npm install @openzeppelin/contracts
```

### 2. 配置网络
在 `hardhat.config.js` 中配置Sepolia测试网:
```javascript
module.exports = {
  networks: {
    sepolia: {
      url: "https://sepolia.infura.io/v3/YOUR_INFURA_KEY",
      accounts: ["YOUR_PRIVATE_KEY"]
    }
  }
};
```

### 3. 部署合约
```bash
# 修改 deploy-exchange.js 中的 YD_TOKEN_ADDRESS
# 然后执行部署
npx hardhat run deploy-exchange.js --network sepolia
```

## 💡 使用方法

### 流动性管理

#### 添加流动性
```solidity
// 1. 授权YD代币
ydToken.approve(exchangeAddress, ydAmount);

// 2. 添加流动性
exchange.addLiquidity{value: ethAmount}(ydAmount);
```

#### 移除流动性
```solidity
// 移除流动性，获得ETH和YD
exchange.removeLiquidity(liquidityAmount);
```

### 代币兑换

#### ETH 兑换 YD
```solidity
// 获取预估输出
uint256 estimatedYD = exchange.getETHToYDOutputAmount(ethAmount);

// 设置滑点保护(5%)
uint256 minYDOut = estimatedYD * 95 / 100;

// 执行兑换
exchange.swapETHForYD{value: ethAmount}(minYDOut);
```

#### YD 兑换 ETH
```solidity
// 1. 授权YD代币
ydToken.approve(exchangeAddress, ydAmount);

// 2. 获取预估输出
uint256 estimatedETH = exchange.getYDToETHOutputAmount(ydAmount);

// 3. 执行兑换
exchange.swapYDForETH(ydAmount, minETHOut);
```

## 📊 经济模型

### AMM机制
采用恒定乘积公式: `x * y = k`
- x: ETH储备量
- y: YD储备量  
- k: 恒定值

### 手续费结构
- **交易手续费**: 0.3% (30/10000)
- **手续费分配**: 全部奖励给流动性提供者
- **LP代币**: 代表流动性份额，可获得手续费分成

### 价格计算
```
输出数量 = (输入数量 * 储备量_out * (10000 - 30)) / (储备量_in * 10000 + 输入数量 * (10000 - 30))
```

## 🛡️ 安全考虑

### 滑点保护
- 用户可设置最小输出数量
- 防止价格波动造成的损失
- 建议设置3-5%的滑点容忍度

### 流动性保护
- 最小流动性锁定机制
- 防止流动性池被完全抽干
- 首次添加流动性时锁定1000个LP代币

### 重入攻击防护
- 所有外部调用使用ReentrancyGuard
- 状态更新在外部调用之前完成
- 遵循Checks-Effects-Interactions模式

## 📈 监控和分析

### 关键事件
```solidity
event LiquidityAdded(address indexed provider, uint256 ethAmount, uint256 ydAmount, uint256 liquidity);
event LiquidityRemoved(address indexed provider, uint256 ethAmount, uint256 ydAmount, uint256 liquidity);
event TokensSwapped(address indexed user, uint256 ethIn, uint256 ydOut, uint256 ethReserve, uint256 ydReserve);
event YDSwapped(address indexed user, uint256 ydIn, uint256 ethOut, uint256 ethReserve, uint256 ydReserve);
```

### 查询函数
```solidity
// 获取储备量
function getReserves() external view returns (uint256 ethRes, uint256 ydRes, uint256 totalLiq);

// 获取当前汇率
function getCurrentRate() external view returns (uint256 rate);

// 预估兑换输出
function getETHToYDOutputAmount(uint256 ethIn) external view returns (uint256 ydOut);
function getYDToETHOutputAmount(uint256 ydIn) external view returns (uint256 ethOut);
```

## 🔍 测试示例

运行完整的交互示例:
```bash
npx hardhat run exchange-usage-example.js --network sepolia
```

## ⚠️ 注意事项

1. **首次部署**: 需要先部署YD Token合约
2. **初始流动性**: 建议由项目方添加初始流动性
3. **价格影响**: 大额交易可能造成较大价格影响
4. **Gas费用**: 复杂交易需要较高的Gas限制
5. **测试环境**: 建议先在测试网充分测试

## 🤝 贡献指南

欢迎提交Issue和Pull Request来改进合约功能和安全性。

## 📄 许可证

MIT License