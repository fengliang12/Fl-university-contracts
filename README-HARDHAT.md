# Hardhat 智能合约项目

这是一个基于 Hardhat 的智能合约开发项目，已经完成了基本的初始化配置。

## 🚀 项目特性

- ✅ Hardhat 开发环境
- ✅ ESM 模块支持
- ✅ TypeScript 配置
- ✅ 测试框架 (Mocha + Chai)
- ✅ OpenZeppelin 合约库
- ✅ 多网络配置支持

## 📦 安装依赖

```bash
npm install
```

## 🛠️ 可用命令

### 编译合约
```bash
npm run compile
# 或
npx hardhat compile
```

### 运行测试
```bash
npm test
# 或
npx hardhat test
```

### 部署合约
```bash
npm run deploy
# 或
npx hardhat run scripts/deploy.js
```

### 启动本地节点
```bash
npm run node
# 或
npx hardhat node
```

### 清理编译文件
```bash
npm run clean
# 或
npx hardhat clean
```

## 📁 项目结构

```
Fl-university-contracts/
├── contracts/          # 智能合约源码
│   ├── Counter.sol     # 示例合约
│   └── Counter.t.sol   # Solidity 测试
├── scripts/            # 部署脚本
│   └── deploy.js       # 基础部署脚本
├── test/               # JavaScript/TypeScript 测试
│   ├── BasicTest.js    # 基础测试示例
│   └── Counter.ts      # Counter 合约测试
├── hardhat.config.ts   # Hardhat 配置
├── package.json        # 项目依赖
└── README-HARDHAT.md   # 项目说明
```

## 🌐 网络配置

项目已配置以下网络：

- **hardhatMainnet**: 本地主网模拟
- **hardhatOp**: 本地 Optimism 模拟
- **sepolia**: Sepolia 测试网

## 📝 开发指南

### 创建新合约

1. 在 `contracts/` 目录下创建 `.sol` 文件
2. 编写合约代码
3. 运行 `npm run compile` 编译

### 编写测试

1. 在 `test/` 目录下创建测试文件
2. 使用以下导入方式：

```javascript
import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.connect();
```

### 部署合约

1. 修改 `scripts/deploy.js` 文件
2. 添加合约部署逻辑：

```javascript
const ContractFactory = await ethers.getContractFactory("YourContract");
const contract = await ContractFactory.deploy();
await contract.waitForDeployment();
console.log("合约部署到:", await contract.getAddress());
```

## ⚠️ 注意事项

- 项目使用 ESM 模块 (`"type": "module"`)
- 需要使用 `import { network } from "hardhat"` 和 `const { ethers } = await network.connect()` 来导入 ethers
- Node.js 版本警告可以忽略，项目仍能正常运行

## 🎯 下一步

1. 在 `contracts/` 目录添加你的智能合约
2. 在 `test/` 目录编写对应的测试
3. 修改 `scripts/deploy.js` 来部署你的合约
4. 根据需要配置额外的网络

祝你开发愉快！ 🎉