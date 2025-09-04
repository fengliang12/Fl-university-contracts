// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

// ETHYDExchange 合约部署到: 0x732C6178748D8c72AD65a0b6e581d267d453E1d1

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/math/Math.sol";

/**
 * @title ETH/YD Exchange Contract
 * @dev 基于AMM(自动做市商)模型的ETH/YD代币兑换合约
 * 实现恒定乘积公式: x * y = k
 * 其中 x = ETH储备量, y = YD储备量, k = 恒定值
 */
contract ETHYDExchange is ERC20, ReentrancyGuard, Ownable {
    IERC20 public immutable ydToken;

    // 流动性池储备量
    uint256 public ethReserve;
    uint256 public ydReserve;

    // 交易手续费 (0.3% = 30/10000)
    uint256 public constant FEE_RATE = 30;
    uint256 public constant FEE_DENOMINATOR = 10000;

    // 最小流动性锁定量 (进一步降低以支持小额测试)
    uint256 public constant MINIMUM_LIQUIDITY = 1;

    // 事件定义
    event LiquidityAdded(
        address indexed provider,
        uint256 ethAmount,
        uint256 ydAmount,
        uint256 liquidity
    );

    event LiquidityRemoved(
        address indexed provider,
        uint256 ethAmount,
        uint256 ydAmount,
        uint256 liquidity
    );

    event TokensSwapped(
        address indexed user,
        uint256 ethIn,
        uint256 ydOut,
        uint256 ethReserve,
        uint256 ydReserve
    );

    event YDSwapped(
        address indexed user,
        uint256 ydIn,
        uint256 ethOut,
        uint256 ethReserve,
        uint256 ydReserve
    );

    event EmergencyWithdraw(
        address indexed owner,
        uint256 ethAmount,
        uint256 ydAmount
    );

    constructor(
        address _ydToken
    ) ERC20("ETH-YD LP Token", "ETH-YD-LP") Ownable(msg.sender) {
        //验证地址有效性
        require(_ydToken != address(0), "Invalid YD token address");
        // 将地址转换为IERC20接口实例
        ydToken = IERC20(_ydToken);
    }

    /**
     * @dev 添加流动性
     * @param ydAmount YD代币数量
     * @return liquidity 获得的流动性代币数量
     */
    function addLiquidity(
        uint256 ydAmount
    ) external payable nonReentrant returns (uint256 liquidity) {
        require(msg.value > 0, "ETH amount must be greater than 0");
        require(ydAmount > 0, "YD amount must be greater than 0");

        uint256 ethAmount = msg.value;
        uint256 totalSupply = totalSupply();

        if (totalSupply == 0) {
            // 首次添加流动性 - 添加溢出保护
            require(
                ethAmount <= type(uint128).max && ydAmount <= type(uint128).max,
                "Amount too large"
            );
            liquidity = Math.sqrt(ethAmount * ydAmount) - MINIMUM_LIQUIDITY;
            require(liquidity > 0, "Insufficient liquidity for initial mint");
            _mint(address(0xdead), MINIMUM_LIQUIDITY); // 永久锁定最小流动性到死地址
        } else {
            // 后续添加流动性，需要按比例添加
            uint256 ethLiquidity = (ethAmount * totalSupply) / ethReserve;
            uint256 ydLiquidity = (ydAmount * totalSupply) / ydReserve;
            liquidity = Math.min(ethLiquidity, ydLiquidity);

            require(liquidity > 0, "Insufficient liquidity minted");

            // 检查比例是否合理，防止用户损失过多代币
            uint256 ethUsed = (liquidity * ethReserve) / totalSupply;
            uint256 ydUsed = (liquidity * ydReserve) / totalSupply;

            // 如果用户提供的代币超出比例要求，应该退还多余部分
            if (ethAmount > ethUsed) {
                uint256 ethRefund = ethAmount - ethUsed;
                (bool success, ) = msg.sender.call{value: ethRefund}("");
                require(success, "ETH refund failed");
                ethAmount = ethUsed;
            }

            if (ydAmount > ydUsed) {
                ydAmount = ydUsed; // 只转移需要的数量
            }
        }

        // 转移YD代币到合约
        require(
            ydToken.transferFrom(msg.sender, address(this), ydAmount),
            "YD token transfer failed"
        );

        // 更新储备量
        ethReserve += ethAmount;
        ydReserve += ydAmount;

        // 铸造流动性代币
        _mint(msg.sender, liquidity);

        emit LiquidityAdded(msg.sender, ethAmount, ydAmount, liquidity);
    }

    /**
     * @dev 移除流动性
     * @param liquidity 要移除的流动性代币数量
     * @return ethAmount 返还的ETH数量
     * @return ydAmount 返还的YD代币数量
     */
    function removeLiquidity(
        uint256 liquidity
    ) external nonReentrant returns (uint256 ethAmount, uint256 ydAmount) {
        require(liquidity > 0, "Liquidity must be greater than 0");
        require(
            balanceOf(msg.sender) >= liquidity,
            "Insufficient liquidity balance"
        );

        uint256 totalSupply = totalSupply();

        // 计算应返还的ETH和YD数量
        ethAmount = (liquidity * ethReserve) / totalSupply;
        ydAmount = (liquidity * ydReserve) / totalSupply;

        require(ethAmount > 0 && ydAmount > 0, "Insufficient liquidity burned");

        // 销毁流动性代币
        _burn(msg.sender, liquidity);

        // 更新储备量
        ethReserve -= ethAmount;
        ydReserve -= ydAmount;

        // 转移资产给用户
        require(
            ydToken.transfer(msg.sender, ydAmount),
            "YD token transfer failed"
        );

        // 转移ETH给用户
        (bool success, ) = msg.sender.call{value: ethAmount}("");
        require(success, "ETH transfer failed");

        emit LiquidityRemoved(msg.sender, ethAmount, ydAmount, liquidity);
    }

    /**
     * @dev ETH兑换YD代币
     * @param minYDOut 最小输出YD数量（滑点保护）
     * @return ydOut 实际输出的YD数量
     */
    function swapETHForYD(
        uint256 minYDOut
    ) external payable nonReentrant returns (uint256 ydOut) {
        require(msg.value > 0, "ETH amount must be greater than 0");
        require(ethReserve > 0 && ydReserve > 0, "Insufficient liquidity");

        uint256 ethIn = msg.value;

        // 计算输出的YD数量（扣除手续费）
        uint256 ethInWithFee = ethIn * (FEE_DENOMINATOR - FEE_RATE);
        uint256 numerator = ethInWithFee * ydReserve;
        uint256 denominator = (ethReserve * FEE_DENOMINATOR) + ethInWithFee;
        ydOut = numerator / denominator;

        require(ydOut >= minYDOut, "Insufficient output amount");
        require(ydOut < ydReserve, "Insufficient YD reserve");

        // 更新储备量
        ethReserve += ethIn;
        ydReserve -= ydOut;

        // 转移YD代币给用户
        require(
            ydToken.transfer(msg.sender, ydOut),
            "YD token transfer failed"
        );

        emit TokensSwapped(msg.sender, ethIn, ydOut, ethReserve, ydReserve);
    }

    /**
     * @dev YD代币兑换ETH
     * @param ydIn 输入的YD数量
     * @param minETHOut 最小输出ETH数量（滑点保护）
     * @return ethOut 实际输出的ETH数量
     */
    function swapYDForETH(
        uint256 ydIn,
        uint256 minETHOut
    ) external nonReentrant returns (uint256 ethOut) {
        require(ydIn > 0, "YD amount must be greater than 0");
        require(ethReserve > 0 && ydReserve > 0, "Insufficient liquidity");

        // 计算输出的ETH数量（扣除手续费）
        uint256 ydInWithFee = ydIn * (FEE_DENOMINATOR - FEE_RATE);
        uint256 numerator = ydInWithFee * ethReserve;
        uint256 denominator = (ydReserve * FEE_DENOMINATOR) + ydInWithFee;
        ethOut = numerator / denominator;

        require(ethOut >= minETHOut, "Insufficient output amount");
        require(ethOut < ethReserve, "Insufficient ETH reserve");

        // 转移YD代币到合约
        require(
            ydToken.transferFrom(msg.sender, address(this), ydIn),
            "YD token transfer failed"
        );

        // 更新储备量
        ydReserve += ydIn;
        ethReserve -= ethOut;

        // 转移ETH给用户
        (bool success, ) = msg.sender.call{value: ethOut}("");
        require(success, "ETH transfer failed");

        emit YDSwapped(msg.sender, ydIn, ethOut, ethReserve, ydReserve);
    }

    /**
     * @dev 获取ETH兑换YD的预估输出量
     * @param ethIn 输入的ETH数量
     * @return ydOut 预估输出的YD数量
     */
    function getETHToYDOutputAmount(
        uint256 ethIn
    ) external view returns (uint256 ydOut) {
        require(ethIn > 0, "ETH amount must be greater than 0");
        require(ethReserve > 0 && ydReserve > 0, "Insufficient liquidity");

        // 计算扣除手续费后的有效输入
        uint256 ethInWithFee = ethIn * (FEE_DENOMINATOR - FEE_RATE);
        // 计算输出的YD数量（扣除手续费）
        uint256 numerator = ethInWithFee * ydReserve;
        uint256 denominator = (ethReserve * FEE_DENOMINATOR) + ethInWithFee;
        ydOut = numerator / denominator;
    }

    /**
     * @dev 获取YD兑换ETH的预估输出量
     * @param ydIn 输入的YD数量
     * @return ethOut 预估输出的ETH数量
     */
    function getYDToETHOutputAmount(
        uint256 ydIn
    ) external view returns (uint256 ethOut) {
        require(ydIn > 0, "YD amount must be greater than 0");
        require(ethReserve > 0 && ydReserve > 0, "Insufficient liquidity");

        uint256 ydInWithFee = ydIn * (FEE_DENOMINATOR - FEE_RATE);
        uint256 numerator = ydInWithFee * ethReserve;
        uint256 denominator = (ydReserve * FEE_DENOMINATOR) + ydInWithFee;
        ethOut = numerator / denominator;
    }

    /**
     * @dev 获取当前汇率 (1 ETH = ? YD)
     * @return rate 当前汇率
     */
    function getCurrentRate() external view returns (uint256 rate) {
        if (ethReserve == 0) return 0;
        rate = (ydReserve * 1e18) / ethReserve;
    }

    /**
     * @dev 获取流动性池信息
     * @return ethRes ETH储备量
     * @return ydRes YD储备量
     * @return totalLiq 总流动性代币供应量
     */
    function getReserves()
        external
        view
        returns (uint256 ethRes, uint256 ydRes, uint256 totalLiq)
    {
        ethRes = ethReserve;
        ydRes = ydReserve;
        totalLiq = totalSupply();
    }

    /**
     * @dev 紧急提取函数（仅所有者）
     * @notice 警告：此函数会清空流动性池，影响所有流动性提供者
     */
    function emergencyWithdraw() external onlyOwner nonReentrant {
        uint256 ethBalance = address(this).balance;
        uint256 ydBalance = ydToken.balanceOf(address(this));

        // 记录事件以便追踪
        emit EmergencyWithdraw(owner(), ethBalance, ydBalance);

        if (ethBalance > 0) {
            (bool success, ) = owner().call{value: ethBalance}("");
            require(success, "ETH transfer failed");
        }

        if (ydBalance > 0) {
            require(
                ydToken.transfer(owner(), ydBalance),
                "YD token transfer failed"
            );
        }

        // 清空储备量
        ethReserve = 0;
        ydReserve = 0;
    }

    // 接收ETH
    receive() external payable {
        // 允许合约接收ETH，但不执行任何操作
        // 用户需要调用具体的兑换函数
    }
}
