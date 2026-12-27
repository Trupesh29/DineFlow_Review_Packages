# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: historical-ui.spec.ts >> Historical unpaid bill action availability
- Location: docs\milestones\M2F_FINAL_ACCEPTANCE\probes\historical-ui.spec.ts:5:1

# Error details

```
Test timeout of 240000ms exceeded.
```

# Page snapshot

```yaml
- generic [ref=f2e4]:
  - banner [ref=f2e5]:
    - generic [ref=f2e6]:
      - paragraph [ref=f2e7]: Ramanam · Cashier workspace
      - heading "Checkout command center" [level=1] [ref=f2e8]
    - button "Sign out" [ref=f2e10]
  - main [ref=f2e14]:
    - generic [ref=f2e15]:
      - generic [ref=f2e16]:
        - generic [ref=f2e17]:
          - paragraph [ref=f2e18]: Review visits, finalize bills, and record verified payments.
          - generic [ref=f2e19]: Authorized
        - status [ref=f2e21]:
          - generic [ref=f2e25]: Authenticated cashier workspace · Actor verified by server
      - generic [ref=f2e26]:
        - generic [ref=f2e27]:
          - generic [ref=f2e28]:
            - paragraph [ref=f2e29]: Bill requests
            - paragraph [ref=f2e30]: "0"
          - generic [ref=f2e31]:
            - paragraph [ref=f2e32]: Outstanding (0)
            - paragraph [ref=f2e33]: ₹0.00
          - generic [ref=f2e34]:
            - paragraph [ref=f2e35]: Collected (1)
            - paragraph [ref=f2e36]: ₹178.50
        - generic [ref=f2e37]:
          - tablist "Cashier views" [ref=f2e38]:
            - tab "Checkout queue (0)" [selected] [ref=f2e39]
            - tab "Transactions (1)" [ref=f2e40]
          - button "Refresh billing data" [ref=f2e41]: Refresh
        - status [ref=f2e48]:
          - generic [ref=f2e51]: No active or pending checkout bills right now.
```
