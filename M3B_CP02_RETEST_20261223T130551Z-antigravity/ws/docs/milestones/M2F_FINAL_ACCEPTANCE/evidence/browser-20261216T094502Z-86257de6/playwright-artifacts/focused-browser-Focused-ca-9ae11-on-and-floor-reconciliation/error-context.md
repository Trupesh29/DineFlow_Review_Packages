# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: focused-browser.spec.ts >> Focused cancellation and floor reconciliation
- Location: docs\milestones\M2F_FINAL_ACCEPTANCE\probes\focused-browser.spec.ts:38:1

# Error details

```
Test timeout of 240000ms exceeded.
```

# Page snapshot

```yaml
- generic [ref=e4]:
  - banner [ref=e5]:
    - generic [ref=e6]:
      - paragraph [ref=e7]: Ramanam · Waiter workspace
      - heading "Service workspace" [level=1] [ref=e8]
    - button "Sign out" [ref=e10]
  - main [ref=e14]:
    - generic [ref=e15]:
      - generic [ref=e16]:
        - generic [ref=e17]:
          - paragraph [ref=e18]: Live restaurant floor and dining-session activation.
          - generic [ref=e19]: Authorized
        - status [ref=e21]:
          - generic [ref=e25]: Authenticated waiter workspace · Actor verified by server
      - navigation "Waiter workspace sections" [ref=e26]:
        - button "Floor" [ref=e27]
        - button "Orders" [ref=e28]
        - button "POS" [ref=e29]
        - button "Serving" [ref=e30]
        - button "Requests" [ref=e31]
      - generic [ref=e32]:
        - status [ref=e33]:
          - generic [ref=e37]: Table T1 marked clean and is now AVAILABLE.
        - generic [ref=e38]:
          - generic [ref=e39]:
            - paragraph [ref=e40]: Available
            - paragraph [ref=e41]: "7"
          - generic [ref=e42]:
            - paragraph [ref=e43]: Occupied
            - paragraph [ref=e44]: "1"
          - generic [ref=e45]:
            - paragraph [ref=e46]: Cleaning
            - paragraph [ref=e47]: "0"
          - generic [ref=e48]:
            - paragraph [ref=e49]: Disabled
            - paragraph [ref=e50]: "0"
        - generic [ref=e51]:
          - generic [ref=e52]:
            - generic [ref=e53]:
              - generic [ref=e54]:
                - heading "Live floor" [level=2] [ref=e55]
                - paragraph [ref=e56]: Restaurant tables and active visits
              - button "Refresh" [active] [ref=e57]
            - generic [ref=e58]:
              - generic [ref=e59]:
                - heading "Main Hall" [level=3] [ref=e60]
                - generic [ref=e61]:
                  - button "T1 AVAILABLE 4 seats" [ref=e62]:
                    - generic [ref=e63]:
                      - generic [ref=e64]: T1
                      - generic [ref=e65]: AVAILABLE
                    - paragraph [ref=e66]: 4 seats
                  - button "T2 OCCUPIED 2 guests" [ref=e67]:
                    - generic [ref=e68]:
                      - generic [ref=e69]: T2
                      - generic [ref=e70]: OCCUPIED
                    - paragraph [ref=e71]: 2 guests
                  - button "T3 AVAILABLE 4 seats" [ref=e72]:
                    - generic [ref=e73]:
                      - generic [ref=e74]: T3
                      - generic [ref=e75]: AVAILABLE
                    - paragraph [ref=e76]: 4 seats
                  - button "T4 AVAILABLE 4 seats" [ref=e77]:
                    - generic [ref=e78]:
                      - generic [ref=e79]: T4
                      - generic [ref=e80]: AVAILABLE
                    - paragraph [ref=e81]: 4 seats
                  - button "T5 AVAILABLE 6 seats" [ref=e82]:
                    - generic [ref=e83]:
                      - generic [ref=e84]: T5
                      - generic [ref=e85]: AVAILABLE
                    - paragraph [ref=e86]: 6 seats
              - generic [ref=e87]:
                - heading "Courtyard" [level=3] [ref=e88]
                - generic [ref=e89]:
                  - button "T6 AVAILABLE 4 seats" [ref=e90]:
                    - generic [ref=e91]:
                      - generic [ref=e92]: T6
                      - generic [ref=e93]: AVAILABLE
                    - paragraph [ref=e94]: 4 seats
                  - button "T7 AVAILABLE 4 seats" [ref=e95]:
                    - generic [ref=e96]:
                      - generic [ref=e97]: T7
                      - generic [ref=e98]: AVAILABLE
                    - paragraph [ref=e99]: 4 seats
                  - button "T8 AVAILABLE 2 seats" [ref=e100]:
                    - generic [ref=e101]:
                      - generic [ref=e102]: T8
                      - generic [ref=e103]: AVAILABLE
                    - paragraph [ref=e104]: 2 seats
          - generic [ref=e105]:
            - heading "Table T1" [level=3] [ref=e106]
            - generic [ref=e107]:
              - paragraph [ref=e108]: Main Hall · Capacity 4 seats
              - generic [ref=e109]:
                - generic [ref=e110]: Number of guests
                - spinbutton "Number of guests" [ref=e111]: "2"
              - generic [ref=e112]:
                - generic [ref=e113]: Primary waiter
                - combobox "Primary waiter" [ref=e114]:
                  - option "Rahul Verma" [selected]
              - button "Activate table" [ref=e115]
              - status [ref=e116]:
                - generic [ref=e119]: Only staff opens a visit. Permanent QR scans do not create a session.
  - navigation "Mobile workspace navigation" [ref=e120]:
    - button "Live floor" [ref=e121]
    - button "Orders" [ref=e122]
    - button "POS" [ref=e123]
    - button "Serving" [ref=e124]
```
