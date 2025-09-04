# Sepolia 测试网部署指南

## 🚀 部署前准备清单

### 1. 配置环境变量

编辑 `.env` 文件，替换以下占位符：

```bash
# 部署账户私钥 (不要包含0x前缀)
PRIVATE_KEY=your_actual_private_key_without_0x

# Sepolia RPC URL
SEPOLIA_RPC_URL=https://sepolia.infura.io/v3/YOUR_ACTUAL_INFURA_PROJECT_ID

# Etherscan API 密钥
ETHERSCAN_API_KEY=your_actual_etherscan_api_key
```

### 2. 获取必要的服务

#### 🔗 RPC 节点服务

选择以下任一服务：

- **Infura**: https://infura.io (推荐)
- **Alchemy**: https://alchemy.com
- **QuickNode**: https://quicknode.com

#### 🔍 Etherscan API 密钥

- 访问: https://etherscan.io/apis
- 注册账户并创建免费 API 密钥

### 3. 准备钱包地址

编辑 `config/wallets.json` 中的 `sepolia` 部分：

```json
"sepolia": {
  "teamWallet": "0xYourMetaMaskAccount1",
  "investorWallet": "0xYourMetaMaskAccount2",
  "airdropWallet": "0xYourMetaMaskAccount3",
  "liquidityWallet": "0xYourMetaMaskAccount4",
  "courseRewardWallet": "0xYourMetaMaskAccount5"
}
```

### 4. 获取测试网 ETH

为部署账户获取 Sepolia ETH：

- [Sepolia Faucet](https://sepoliafaucet.com/)
- [Alchemy Sepolia Faucet](https://sepoliafaucet.com/)
- [Infura Sepolia Faucet](https://www.infura.io/faucet)

**建议获取 0.5-1 ETH 用于部署和测试**

## 🔧 部署步骤

### 1. 验证配置

```bash
# 检查网络连接
npx hardhat console --network sepolia

# 在控制台中检查账户余额
const balance = await ethers.provider.getBalance("YOUR_DEPLOYER_ADDRESS");
console.log("Balance:", ethers.formatEther(balance), "ETH");
```

### 2. 执行部署

```bash
# 编译合约
npx hardhat compile

# 部署到 Sepolia
npx hardhat run scripts/deploy.js --network sepolia
```

### 3. 验证合约 (可选)

```bash
# 验证 YDToken 合约
npx hardhat verify --network sepolia DEPLOYED_YDTOKEN_ADDRESS "TEAM_WALLET" "INVESTOR_WALLET" "AIRDROP_WALLET" "LIQUIDITY_WALLET" "COURSE_REWARD_WALLET"

# 验证 Course 合约
npx hardhat verify --network sepolia DEPLOYED_COURSE_ADDRESS "YDTOKEN_ADDRESS"

# 验证 ETHYDExchange 合约
npx hardhat verify --network sepolia DEPLOYED_EXCHANGE_ADDRESS "YDTOKEN_ADDRESS"
```

## 📋 部署后配置

### 1. 设置课程合约权限

```javascript
// 给 Course 合约添加铸币权限
const ydToken = await ethers.getContractAt("YDToken", "YDTOKEN_ADDRESS");
await ydToken.setCourseContract("COURSE_CONTRACT_ADDRESS");
```

### 2. 代币分配验证

检查各钱包的代币余额：

- 投资人钱包: 150,000 YD
- 空投钱包: 250,000 YD
- 流动性钱包: 200,000 YD
- 课程奖励钱包: 200,000 YD
- 团队钱包: 0 YD (锁仓中)

## ⚠️ 安全提醒

1. **私钥安全**: 绝不要将 `.env` 文件提交到 Git
2. **测试网使用**: 仅在测试网使用，主网部署需要额外审计
3. **权限管理**: 部署后及时转移合约所有权
4. **备份**: 保存好部署地址和交易哈希

## 🔍 故障排除

### 常见错误

1. **私钥格式错误**: 确保私钥不包含 `0x` 前缀
2. **余额不足**: 确保部署账户有足够的 ETH
3. **网络连接**: 检查 RPC URL 是否正确
4. **Gas 费用**: 如遇 Gas 错误，可在配置中调整 gasPrice

### 获取帮助

- Hardhat 文档: https://hardhat.org/docs
- Sepolia 区块浏览器: https://sepolia.etherscan.io
- OpenZeppelin 文档: https://docs.openzeppelin.com
