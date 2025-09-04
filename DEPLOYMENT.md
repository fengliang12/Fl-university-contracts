# 合约部署指南

## 📋 概述

本项目包含两个主要合约：
- **YDToken**: ERC20代币合约，包含团队锁仓和课程奖励功能
- **ETHYDExchange**: AMM交换合约，实现ETH/YD代币兑换

## 🔧 部署配置

### 1. 钱包地址配置

编辑 `config/wallets.json` 文件，为不同网络配置钱包地址：

```json
{
  "localhost": {
    "teamWallet": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
    "investorWallet": "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
    "airdropWallet": "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
    "liquidityWallet": "0x90F79bf6EB2c4f870365E785982E1f101E93b906",
    "courseRewardWallet": "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65"
  },
  "sepolia": {
    "teamWallet": "你的团队钱包地址",
    "investorWallet": "你的投资人钱包地址",
    "airdropWallet": "你的空投钱包地址",
    "liquidityWallet": "你的流动性钱包地址",
    "courseRewardWallet": "你的课程奖励钱包地址"
  }
}
```

### 2. 钱包地址说明

| 钱包类型 | 用途 | 代币分配 |
|---------|------|----------|
| teamWallet | 团队钱包 | 20% (200,000 YD) - 锁仓2年后线性释放 |
| investorWallet | 投资人钱包 | 15% (150,000 YD) - 立即分配 |
| airdropWallet | 空投钱包 | 25% (250,000 YD) - 立即分配 |
| liquidityWallet | 流动性钱包 | 20% (200,000 YD) - 立即分配 |
| courseRewardWallet | 课程奖励钱包 | 20% (200,000 YD) - 立即分配 |

## 🚀 部署命令

### 本地测试网部署
```bash
# 启动本地节点
npx hardhat node

# 部署到本地网络
npx hardhat run scripts/deploy.js --network localhost
```

### Sepolia 测试网部署

#### 部署前准备

1. **配置环境变量**（在 `.env` 文件中）：
   ```
   SEPOLIA_RPC_URL=https://sepolia.infura.io/v3/YOUR_PROJECT_ID
   PRIVATE_KEY=your_private_key_here
   ETHERSCAN_API_KEY=your_etherscan_api_key
   ```

2. **确保账户有足够的 SepoliaETH**（建议至少 0.1 ETH）

3. **更新钱包配置**：
   编辑 `config/wallets.json` 中的 `sepolia` 配置，使用你的实际钱包地址

#### 执行部署

```bash
npx hardhat run scripts/deploy.js --network sepolia
```

**输出示例**：
```
开始部署合约...
当前网络: sepolia
部署账户: 0x1234567890123456789012345678901234567890
账户余额: 0.5 ETH
使用钱包配置:
- 团队钱包: 0xTeamWalletAddress...
- 投资人钱包: 0xInvestorWalletAddress...
...
YDToken 合约部署到: 0xYDTokenContractAddress
ETHYDExchange 合约部署到: 0xETHYDExchangeContractAddress
部署信息已保存到: deployments/sepolia.json
🎉 部署完成!
```

### 主网部署
```bash
# ⚠️ 主网部署前请仔细检查所有配置
npx hardhat run scripts/deploy.js --network mainnet
```

## 📁 部署输出

部署完成后，会在 `deployments/` 目录下生成部署信息文件：

```json
{
  "network": "sepolia",
  "deployer": "0x...",
  "timestamp": "2024-01-20T10:30:00.000Z",
  "contracts": {
    "YDToken": "0x...",
    "ETHYDExchange": "0x..."
  },
  "wallets": {
    "teamWallet": "0x...",
    "investorWallet": "0x...",
    "airdropWallet": "0x...",
    "liquidityWallet": "0x...",
    "courseRewardWallet": "0x..."
  }
}
```

## ⚠️ 重要提醒

1. **私钥安全**: 确保部署账户有足够的ETH支付gas费用
2. **地址验证**: 部署前仔细检查所有钱包地址的正确性
3. **网络确认**: 确保连接到正确的网络
4. **备份信息**: 保存好部署信息文件，包含合约地址等重要信息

## 🔍 验证部署

部署完成后，可以通过以下方式验证：

```bash
# 编译合约
npx hardhat compile

# 本地测试部署
npx hardhat run scripts/deploy.js --network hardhat

# 运行测试
npx hardhat test

# 验证合约（需要配置API密钥）
npx hardhat verify --network sepolia <合约地址> <构造函数参数>
```

## 📊 部署测试结果

✅ **本地测试部署成功**：
- YDToken 合约地址: `0x5FbDB2315678afecb367f032d93F642f64180aa3`
- ETHYDExchange 合约地址: `0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512`
- 部署信息保存在: `deployments/hardhat.json`
- 所有钱包地址配置正确加载
- 合约构造函数参数正确传递

## 📞 技术支持

如遇到部署问题，请检查：
1. 网络配置是否正确
2. 钱包地址格式是否有效
3. 账户余额是否充足
4. 合约代码是否编译成功