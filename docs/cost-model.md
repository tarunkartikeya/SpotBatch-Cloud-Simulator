# SpotBatch Cloud Simulator: Cost Intelligence & Economic Model

## 1. Cloud Pricing Assumptions
All prices in SpotBatch are illustrative simulation parameters. They model realistic cloud provider market ratios:
- **Spot Virtual Machine Hourly Rate**: Default $\$0.040/\text{hr}$ (represents a ~70% to 75% market discount).
- **On-Demand Baseline Hourly Rate**: Default $\$0.170/\text{hr}$ (represents non-preemptible baseline).
- **Checkpoint Storage Rate**: Default $\$0.00003/\text{GB-hr}$ (models hyperscale object/block storage).
- **Billing Granularity**: 1-second increments with no artificial minimum rounding.

## 2. Mathematical Cost Accounting

### 2.1 Actual Spot Strategy Compute Cost
For all VMs $v \in \text{Fleet}$:
$$\text{Cost}_{\text{compute}} = \sum_{v} \left( \frac{\text{UptimeSeconds}(v)}{3600} \times \text{HourlyPrice}(v) \right)$$

### 2.2 Checkpoint Overhead & Storage Cost
For all snapshots $c \in \text{Checkpoints}$:
$$\text{Cost}_{\text{storage}} = \sum_{c} \left( \frac{\text{SizeMB}(c)}{1024} \times \text{Rate}_{\text{storage}} \right)$$
$$\text{Cost}_{\text{overhead}} = \left( \frac{\sum_{c} \text{OverheadSeconds}(c)}{3600} \right) \times \text{Price}_{\text{spot}}$$

### 2.3 Equivalent On-Demand Baseline
To calculate a fair and rigorous financial comparison, the baseline cost answers:
*"What would the exact same set of successfully completed tasks have cost if executed without preemptions on standard On-Demand instances?"*
$$\text{Baseline}_{\text{ondemand}} = \sum_{t \in \text{CompletedTasks}} \left( \frac{\text{NominalDuration}(t)}{3600} \times \text{Price}_{\text{ondemand}} \right)$$

### 2.4 Net Savings
$$\text{Savings}_{\text{absolute}} = \max\left(0, \text{Baseline}_{\text{ondemand}} - \text{Cost}_{\text{simulated}}\right)$$
$$\text{Savings}_{\text{percentage}} = \left( \frac{\text{Baseline}_{\text{ondemand}} - \text{Cost}_{\text{simulated}}}{\text{Baseline}_{\text{ondemand}}} \right) \times 100\%$$
