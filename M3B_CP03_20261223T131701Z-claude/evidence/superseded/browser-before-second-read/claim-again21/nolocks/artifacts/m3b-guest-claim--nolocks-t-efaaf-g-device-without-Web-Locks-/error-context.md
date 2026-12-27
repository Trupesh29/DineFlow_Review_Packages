# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m3b\guest-claim.spec.ts >> @nolocks two tabs of one phone pressing together end with one working device (without Web Locks)
- Location: tests\e2e\m3b\guest-claim.spec.ts:155:3

# Error details

```
Test timeout of 30000ms exceeded.
```

# Page snapshot

```yaml
- main [ref=f1e3]:
  - generic [ref=f1e4]:
    - generic [ref=f1e5]:
      - paragraph [ref=f1e6]: WELCOME TO
      - heading "Ramanam" [level=1] [ref=f1e7]
      - paragraph [ref=f1e8]: Authentic South Indian
      - paragraph [ref=f1e9]: Table T5 · Main Hall
    - status [ref=f1e11]:
      - generic [ref=f1e15]: Verified table access active. Browse, order, and track your dishes below.
    - generic [ref=f1e16]:
      - button "Menu" [ref=f1e17]
      - button "Orders (1)" [ref=f1e18]
      - button "Service" [ref=f1e19]
      - button "Bill" [ref=f1e20]
    - generic [ref=f1e22]:
      - status [ref=f1e23]:
        - generic [ref=f1e27]: Verified table access active. You can track orders and submit additional orders anytime.
      - generic [ref=f1e29]:
        - generic [ref=f1e30]:
          - generic [ref=f1e31]:
            - paragraph [ref=f1e32]: ORD-143850-897 · QR Order
            - paragraph [ref=f1e33]: 08:08 PM
          - generic [ref=f1e34]: PENDING
        - generic [ref=f1e36]:
          - generic [ref=f1e37]:
            - paragraph [ref=f1e38]: 1 × Rasam
            - paragraph [ref=f1e39]: Waiting for confirmation
          - generic [ref=f1e40]: ₹160
        - generic [ref=f1e41]:
          - generic [ref=f1e42]: Quoted subtotal
          - generic [ref=f1e43]: ₹160
        - button "Withdraw order" [ref=f1e45]
    - generic [ref=f1e46]: Menu prices exclude 5% demo tax.
  - generic [ref=f1e48]:
    - generic [ref=f1e49]:
      - paragraph [ref=f1e50]: 1 item in cart
      - paragraph [ref=f1e51]: ₹160 + tax
    - button "View cart & submit" [ref=f1e52]
```