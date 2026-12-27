# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m3b\visit-journey.spec.ts >> @journey one printed code, two parties, nothing carried over
- Location: tests\e2e\m3b\visit-journey.spec.ts:59:1

# Error details

```
Test timeout of 90000ms exceeded.
```

# Page snapshot

```yaml
- generic [ref=e3]:
  - complementary [ref=e4]:
    - generic [ref=e5]:
      - generic [ref=e6]:
        - generic [ref=e7]: D
        - generic [ref=e8]: DineFlow
      - paragraph [ref=e9]: Owner & Manager workspace
      - navigation "Owner & Manager workspace navigation" [ref=e10]:
        - button "Tables & QR" [ref=e11]
        - button "Menu catalog M2A" [ref=e13]:
          - generic [ref=e14]: Menu catalog
          - generic [ref=e15]: M2A
        - button "Stations & Staff M2A" [ref=e16]:
          - generic [ref=e17]: Stations & Staff
          - generic [ref=e18]: M2A
        - button "Settings & Audit M2A" [ref=e19]:
          - generic [ref=e20]: Settings & Audit
          - generic [ref=e21]: M2A
        - button "Billing & Checkout M2E" [ref=e22]:
          - generic [ref=e23]: Billing & Checkout
          - generic [ref=e24]: M2E
        - generic [ref=e25]:
          - generic [ref=e26]: Restaurant Pulse
          - generic [ref=e27]: M5
        - generic [ref=e28]:
          - generic [ref=e29]: Analytics
          - generic [ref=e30]: M6
    - generic [ref=e31]:
      - paragraph [ref=e32]: Ramanam
      - paragraph [ref=e33]: Authentic South Indian
      - paragraph [ref=e34]: Aarav Mehta · OWNER
  - generic [ref=e35]:
    - banner [ref=e36]:
      - generic [ref=e37]:
        - paragraph [ref=e38]: Ramanam · Owner & Manager workspace
        - heading "Restaurant overview" [level=1] [ref=e39]
      - generic [ref=e40]:
        - generic [ref=e41]: Aarav Mehta
        - button "Sign out" [ref=e42]
    - main [ref=e46]:
      - generic [ref=e47]:
        - generic [ref=e48]:
          - generic [ref=e49]:
            - paragraph [ref=e50]: Ramanam configuration · Tables, menu catalog, kitchen stations, and billing settings.
            - generic [ref=e51]: Authorized
          - status [ref=e53]:
            - generic [ref=e57]: Authenticated owner workspace · Actor verified by server
        - generic [ref=e59]:
          - generic [ref=e60]:
            - generic [ref=e61]:
              - generic [ref=e62]:
                - generic [ref=e63]:
                  - heading "Dining areas & physical tables" [level=2] [ref=e64]
                  - paragraph [ref=e65]: 8 tables across 2 dining areas · Permanent QR locators (not proof of presence)
                - button "Print all QR codes (0)" [disabled] [ref=e66]
              - generic [ref=e71]:
                - generic [ref=e72]:
                  - heading "Main Hall" [level=3] [ref=e73]
                  - generic [ref=e74]:
                    - button "T1 AVAILABLE 4 seats" [ref=e75]:
                      - generic [ref=e76]:
                        - generic [ref=e77]: T1
                        - generic [ref=e78]: AVAILABLE
                      - paragraph [ref=e79]: 4 seats
                    - button "T2 AVAILABLE 4 seats" [ref=e80]:
                      - generic [ref=e81]:
                        - generic [ref=e82]: T2
                        - generic [ref=e83]: AVAILABLE
                      - paragraph [ref=e84]: 4 seats
                    - button "T3 AVAILABLE 4 seats" [ref=e85]:
                      - generic [ref=e86]:
                        - generic [ref=e87]: T3
                        - generic [ref=e88]: AVAILABLE
                      - paragraph [ref=e89]: 4 seats
                    - button "T4 AVAILABLE 4 seats" [ref=e90]:
                      - generic [ref=e91]:
                        - generic [ref=e92]: T4
                        - generic [ref=e93]: AVAILABLE
                      - paragraph [ref=e94]: 4 seats
                    - button "T5 AVAILABLE 6 seats" [active] [ref=e95]:
                      - generic [ref=e96]:
                        - generic [ref=e97]: T5
                        - generic [ref=e98]: AVAILABLE
                      - paragraph [ref=e99]: 6 seats
                - generic [ref=e100]:
                  - heading "Courtyard" [level=3] [ref=e101]
                  - generic [ref=e102]:
                    - button "T6 AVAILABLE 4 seats" [ref=e103]:
                      - generic [ref=e104]:
                        - generic [ref=e105]: T6
                        - generic [ref=e106]: AVAILABLE
                      - paragraph [ref=e107]: 4 seats
                    - button "T7 AVAILABLE 4 seats" [ref=e108]:
                      - generic [ref=e109]:
                        - generic [ref=e110]: T7
                        - generic [ref=e111]: AVAILABLE
                      - paragraph [ref=e112]: 4 seats
                    - button "T8 AVAILABLE 2 seats" [ref=e113]:
                      - generic [ref=e114]:
                        - generic [ref=e115]: T8
                        - generic [ref=e116]: AVAILABLE
                      - paragraph [ref=e117]: 2 seats
            - generic [ref=e118]:
              - heading "Add dining area or table" [level=3] [ref=e119]
              - generic [ref=e120]:
                - generic [ref=e121]:
                  - generic [ref=e122]: New dining area
                  - textbox "New dining area" [ref=e123]:
                    - /placeholder: e.g., Rooftop Terrace
                  - button "Add dining area" [disabled] [ref=e124]
                - generic [ref=e125]:
                  - generic [ref=e126]: New table
                  - generic [ref=e127]:
                    - textbox "New table" [ref=e128]:
                      - /placeholder: e.g., T9
                    - spinbutton "New table capacity" [ref=e129]: "4"
                  - combobox "Target dining area" [ref=e130]:
                    - option "Main Hall" [selected]
                    - option "Courtyard"
                  - button "Add table" [disabled] [ref=e131]
          - generic [ref=e132]:
            - heading "Table T5" [level=3] [ref=e133]
            - generic [ref=e134]:
              - generic [ref=e135]:
                - generic [ref=e136]: Permanent QR code
                - status [ref=e144]:
                  - generic [ref=e147]: No guest address is configured, so there is no QR code to show. Set GUEST_PUBLIC_BASE_URL on the server and restart it.
              - generic [ref=e148]:
                - generic [ref=e149]: Capacity (seats)
                - generic [ref=e150]:
                  - spinbutton "Capacity (seats)" [ref=e151]: "6"
                  - button "Save" [ref=e152]
              - generic [ref=e153]:
                - button "Disable table" [ref=e154]
                - button "Rotate QR" [ref=e155]
```