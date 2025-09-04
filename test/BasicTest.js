const { expect } = require("chai");
const { network, ethers } = require("hardhat");

describe("基础测试", function () {
  let deployer;

  beforeEach(async function () {
    [deployer] = await ethers.getSigners();
  });

  it("应该能够获取部署者地址", async function () {
    expect(deployer.address).to.be.properAddress;
    console.log("部署者地址:", deployer.address);
  });

  it("应该能够获取网络信息", async function () {
    const networkInfo = await ethers.provider.getNetwork();
    console.log("网络链ID:", networkInfo.chainId.toString());
    expect(networkInfo.chainId).to.be.a('bigint');
  });

  // 这里可以添加更多的测试用例
  // 例如合约部署和功能测试
});