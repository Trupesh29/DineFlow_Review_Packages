# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m3b\legacy-first-order.spec.ts >> @expired the order runs out while staff are reading: no late rejection, and POS only after that is on record
- Location: tests\e2e\m3b\legacy-first-order.spec.ts:124:1

# Error details

```
Error: expect(locator).toHaveCount(expected) failed

Locator:  getByText(/verify|DF-OLD1/i)
Expected: 0
Received: 1
Timeout:  5000ms

Call log:
  - Expect "toHaveCount" getByText(/verify|DF-OLD1/i) with timeout 5000ms
  - waiting for getByText(/verify|DF-OLD1/i)
    14 × locator resolved to 1 element
       - unexpected value "1"

```

# Page snapshot

```yaml
- main [ref=e3]:
  - generic [ref=e4]:
    - generic [ref=e5]:
      - paragraph [ref=e6]: WELCOME TO
      - heading "Ramanam" [level=1] [ref=e7]
      - paragraph [ref=e8]: Authentic South Indian
      - paragraph [ref=e9]: Table T5 · Main Hall
    - status [ref=e11]:
      - generic [ref=e15]: Verified table access active. Browse, order, and track your dishes below.
    - generic [ref=e16]:
      - button "Menu" [ref=e17]
      - button "Orders (1)" [ref=e18]
      - button "Service" [ref=e19]
      - button "Bill" [ref=e20]
    - generic [ref=e22]:
      - generic [ref=e23]:
        - searchbox "Search menu" [ref=e24]
        - navigation "Mobile menu categories" [ref=e25]:
          - button "All" [ref=e26]
          - button "Soups" [ref=e27]
          - button "Starters" [ref=e28]
          - button "Traditional Idli" [ref=e29]
          - button "Rice Cakes" [ref=e30]
          - button "Dosa" [ref=e31]
          - button "Rava Dosa" [ref=e32]
          - button "Ayyoo Dosa" [ref=e33]
          - button "Vada" [ref=e34]
          - button "Uthappa" [ref=e35]
          - button "Sadam (Rice)" [ref=e36]
          - button "Parotta" [ref=e37]
          - button "Papadam" [ref=e38]
          - button "Anna Thoda Extraa" [ref=e39]
          - button "Dessertam" [ref=e40]
          - button "Authentic Beverages" [ref=e41]
          - button "Ayyoo Beverages" [ref=e42]
      - region "Explore our menu" [ref=e43]:
        - heading "Explore our menu" [level=2] [ref=e44]
        - generic [ref=e45]:
          - generic [ref=e46]:
            - heading "Soups" [level=3] [ref=e47]
            - generic [ref=e48]: 2 items
          - generic [ref=e49]:
            - generic [ref=e51]:
              - generic [ref=e52]:
                - heading "Rasam" [level=3] [ref=e54]
                - paragraph [ref=e55]: Soups · Veg, Chef Special, Jain
                - paragraph [ref=e56]: The Spicy South Indian Soup
              - generic [ref=e57]:
                - generic [ref=e58]: ₹160
                - button "Customize and add Rasam" [ref=e59]: + Add
            - generic [ref=e61]:
              - generic [ref=e62]:
                - heading "Tomato Soup" [level=3] [ref=e64]
                - paragraph [ref=e65]: Soups · Veg, Jain
                - paragraph [ref=e66]: Soup Made From Ripe Red Tomatoes
              - generic [ref=e67]:
                - generic [ref=e68]: ₹160
                - button "Customize and add Tomato Soup" [ref=e69]: + Add
        - generic [ref=e70]:
          - generic [ref=e71]:
            - heading "Starters" [level=3] [ref=e72]
            - generic [ref=e73]: 8 items
          - generic [ref=e74]:
            - generic [ref=e76]:
              - img "Vegetable Upma" [ref=e77]
              - generic [ref=e78]:
                - heading "Vegetable Upma" [level=3] [ref=e80]
                - paragraph [ref=e81]: Starters · Veg, Jain
                - paragraph [ref=e82]: Made From Suji & Grated Fresh Vegetables
              - generic [ref=e83]:
                - generic [ref=e84]: ₹130
                - button "Customize and add Vegetable Upma" [ref=e85]: + Add
            - generic [ref=e87]:
              - generic [ref=e88]:
                - heading "Fried Idli" [level=3] [ref=e90]
                - paragraph [ref=e91]: Starters · Veg, Jain
                - paragraph [ref=e92]: Crispy Fried Pieces of Idli
              - generic [ref=e93]:
                - generic [ref=e94]: ₹140
                - button "Customize and add Fried Idli" [ref=e95]: + Add
            - generic [ref=e97]:
              - generic [ref=e98]:
                - heading "French Fries" [level=3] [ref=e100]
                - paragraph [ref=e101]: Starters · Veg
                - paragraph [ref=e102]: French Fries With Masala / Plain
                - paragraph [ref=e103]: "Seasoning: Masala / Plain"
              - generic [ref=e104]:
                - generic [ref=e105]: ₹140
                - button "Customize and add French Fries" [ref=e106]: + Add
            - generic [ref=e108]:
              - generic [ref=e109]:
                - heading "Masala Boondi" [level=3] [ref=e111]
                - paragraph [ref=e112]: Starters · Veg, Chef Special, Jain
                - paragraph [ref=e113]: Fried Lentil Balls With Onion, Tomatoes & Special Masala
              - generic [ref=e114]:
                - generic [ref=e115]: ₹160
                - button "Customize and add Masala Boondi" [ref=e116]: + Add
            - generic [ref=e118]:
              - img "Onion Thool Pakoras" [ref=e119]
              - generic [ref=e120]:
                - heading "Onion Thool Pakoras" [level=3] [ref=e122]
                - paragraph [ref=e123]: Starters · Veg
                - paragraph [ref=e124]: Deep Fried Onion Pakoras Served Steaming Hot
              - generic [ref=e125]:
                - generic [ref=e126]: ₹160
                - button "Customize and add Onion Thool Pakoras" [ref=e127]: + Add
            - generic [ref=e129]:
              - generic [ref=e130]:
                - heading "Vegetable Appe" [level=3] [ref=e132]
                - paragraph [ref=e133]: Starters · Veg
                - paragraph [ref=e134]: Crispy, soft-centered veggie bites made from fermented batter, served with chutney.
              - generic [ref=e135]:
                - generic [ref=e136]: ₹160
                - button "Customize and add Vegetable Appe" [ref=e137]: + Add
            - generic [ref=e139]:
              - img "Thayir Boondi" [ref=e140]
              - generic [ref=e141]:
                - heading "Thayir Boondi" [level=3] [ref=e143]
                - paragraph [ref=e144]: Starters · Veg, Jain
                - paragraph [ref=e145]: Boondi Mixed with Sweet Curd
              - generic [ref=e146]:
                - generic [ref=e147]: ₹160
                - button "Customize and add Thayir Boondi" [ref=e148]: + Add
            - generic [ref=e150]:
              - generic [ref=e151]:
                - heading "Crispy Cheese Idli" [level=3] [ref=e153]
                - paragraph [ref=e154]: Starters · Veg, Jain
                - paragraph [ref=e155]: Fried Little Idlis Topped With Cheese
              - generic [ref=e156]:
                - generic [ref=e157]: ₹180
                - button "Customize and add Crispy Cheese Idli" [ref=e158]: + Add
        - generic [ref=e159]:
          - generic [ref=e160]:
            - heading "Traditional Idli" [level=3] [ref=e161]
            - generic [ref=e162]: 5 items
          - generic [ref=e163]:
            - generic [ref=e165]:
              - img "Little Idli" [ref=e166]
              - generic [ref=e167]:
                - heading "Little Idli" [level=3] [ref=e169]
                - paragraph [ref=e170]: Traditional Idli · Veg, Jain
                - paragraph [ref=e171]: Miniature Idlis Served With Chutney and Sambhar
              - generic [ref=e172]:
                - generic [ref=e173]: ₹110
                - button "Customize and add Little Idli" [ref=e174]: + Add
            - generic [ref=e176]:
              - generic [ref=e177]:
                - heading "Butter Idli" [level=3] [ref=e179]
                - paragraph [ref=e180]: Traditional Idli · Veg, Jain
                - paragraph [ref=e181]: Idli Loaded With Butter
              - generic [ref=e182]:
                - generic [ref=e183]: ₹135
                - button "Customize and add Butter Idli" [ref=e184]: + Add
            - generic [ref=e186]:
              - generic [ref=e187]:
                - heading "Rasam Idli" [level=3] [ref=e189]
                - paragraph [ref=e190]: Traditional Idli · Veg, Jain
                - paragraph [ref=e191]: Idli Dipped In Spicy Rasam
              - generic [ref=e192]:
                - generic [ref=e193]: ₹170
                - button "Customize and add Rasam Idli" [ref=e194]: + Add
            - generic [ref=e196]:
              - generic [ref=e197]:
                - heading "Idli Vada" [level=3] [ref=e199]
                - paragraph [ref=e200]: Traditional Idli · Veg, Jain, Combination
                - paragraph [ref=e201]: Combination of Idli & Medu Vada
              - generic [ref=e202]:
                - generic [ref=e203]: ₹170
                - button "Customize and add Idli Vada" [ref=e204]: + Add
            - generic [ref=e206]:
              - img "Thatte Idli" [ref=e207]
              - generic [ref=e208]:
                - heading "Thatte Idli" [level=3] [ref=e210]
                - paragraph [ref=e211]: Traditional Idli · Veg, Chef Special, Jain
                - paragraph [ref=e212]: Jumbo Idli Served With Desi Ghee And Milagai Podi
              - generic [ref=e213]:
                - generic [ref=e214]: ₹210
                - button "Customize and add Thatte Idli" [ref=e215]: + Add
        - generic [ref=e216]:
          - generic [ref=e217]:
            - heading "Rice Cakes" [level=3] [ref=e218]
            - generic [ref=e219]: 6 items
          - generic [ref=e220]:
            - generic [ref=e222]:
              - generic [ref=e223]:
                - heading "Milagai Podi Idli" [level=3] [ref=e225]
                - paragraph [ref=e226]: Rice Cakes · Veg
                - paragraph [ref=e227]: Little Idli Tossed With Milagai Podi And Butter
              - generic [ref=e228]:
                - generic [ref=e229]: ₹190
                - button "Customize and add Milagai Podi Idli" [ref=e230]: + Add
            - generic [ref=e232]:
              - generic [ref=e233]:
                - heading "Achari Idli" [level=3] [ref=e235]
                - paragraph [ref=e236]: Rice Cakes · Veg
                - paragraph [ref=e237]: The Pickle Flavoured Little Idlis
              - generic [ref=e238]:
                - generic [ref=e239]: ₹190
                - button "Customize and add Achari Idli" [ref=e240]: + Add
            - generic [ref=e242]:
              - generic [ref=e243]:
                - heading "Chettinad Idli" [level=3] [ref=e245]
                - paragraph [ref=e246]: Rice Cakes · Veg
                - paragraph [ref=e247]: Spicy Little Idli Tossed In Chettinad Gravy
              - generic [ref=e248]:
                - generic [ref=e249]: ₹190
                - button "Customize and add Chettinad Idli" [ref=e250]: + Add
            - generic [ref=e252]:
              - generic [ref=e253]:
                - heading "Nilgiri Idli" [level=3] [ref=e255]
                - paragraph [ref=e256]: Rice Cakes · Veg, Jain
                - paragraph [ref=e257]: Pudina (Mint) Flavoured Little Idlis
              - generic [ref=e258]:
                - generic [ref=e259]: ₹190
                - button "Customize and add Nilgiri Idli" [ref=e260]: + Add
            - generic [ref=e262]:
              - generic [ref=e263]:
                - heading "Vaghar Idli" [level=3] [ref=e265]
                - paragraph [ref=e266]: Rice Cakes · Veg, Jain
                - paragraph [ref=e267]: Little Idli Tossed In Special Masala
              - generic [ref=e268]:
                - generic [ref=e269]: ₹190
                - button "Customize and add Vaghar Idli" [ref=e270]: + Add
            - generic [ref=e272]:
              - img "Masala Vegetable Idli" [ref=e273]
              - generic [ref=e274]:
                - heading "Masala Vegetable Idli" [level=3] [ref=e276]
                - paragraph [ref=e277]: Rice Cakes · Veg, Chef Special, Spicy
                - paragraph [ref=e278]: Spiced Little Idli Tossed with Sauteed Vegetable
              - generic [ref=e279]:
                - generic [ref=e280]: ₹190
                - button "Customize and add Masala Vegetable Idli" [ref=e281]: + Add
        - generic [ref=e282]:
          - generic [ref=e283]:
            - heading "Dosa" [level=3] [ref=e284]
            - generic [ref=e285]: 18 items
          - generic [ref=e286]:
            - generic [ref=e288]:
              - img "Plain Dosa" [ref=e289]
              - generic [ref=e290]:
                - heading "Plain Dosa" [level=3] [ref=e292]
                - paragraph [ref=e293]: Dosa · Veg, Jain
                - paragraph [ref=e294]: Crispy Classic Plain Dosa
              - generic [ref=e295]:
                - generic [ref=e296]: ₹130
                - button "Customize and add Plain Dosa" [ref=e297]: + Add
            - generic [ref=e299]:
              - generic [ref=e300]:
                - heading "Onion Plain Dosa" [level=3] [ref=e302]
                - paragraph [ref=e303]: Dosa · Veg
                - paragraph [ref=e304]: Dosa With Chopped Onion
              - generic [ref=e305]:
                - generic [ref=e306]: ₹150
                - button "Customize and add Onion Plain Dosa" [ref=e307]: + Add
            - generic [ref=e309]:
              - img "Mysore Dosa" [ref=e310]
              - generic [ref=e311]:
                - heading "Mysore Dosa" [level=3] [ref=e313]
                - paragraph [ref=e314]: Dosa · Veg
                - paragraph [ref=e315]: A Mouthwatering Dosa With Mysore Chutney
              - generic [ref=e316]:
                - generic [ref=e317]: ₹150
                - button "Customize and add Mysore Dosa" [ref=e318]: + Add
            - generic [ref=e320]:
              - generic [ref=e321]:
                - heading "Nilgiri Special Dosa" [level=3] [ref=e323]
                - paragraph [ref=e324]: Dosa · Veg, Jain
                - paragraph [ref=e325]: Pudina (Mint) Flavour In Crispy Dosa
              - generic [ref=e326]:
                - generic [ref=e327]: ₹150
                - button "Customize and add Nilgiri Special Dosa" [ref=e328]: + Add
            - generic [ref=e330]:
              - generic [ref=e331]:
                - heading "Cheese Plain Dosa" [level=3] [ref=e333]
                - paragraph [ref=e334]: Dosa · Veg, Jain
                - paragraph [ref=e335]: Cheesy Crispy Classic Dosa
              - generic [ref=e336]:
                - generic [ref=e337]: ₹170
                - button "Customize and add Cheese Plain Dosa" [ref=e338]: + Add
            - generic [ref=e340]:
              - img "Masala Dosa" [ref=e341]
              - generic [ref=e342]:
                - heading "Masala Dosa" [level=3] [ref=e344]
                - paragraph [ref=e345]: Dosa · Veg, Jain
                - paragraph [ref=e346]: Crispy Dosa With Potato Filling
              - generic [ref=e347]:
                - generic [ref=e348]: ₹170
                - button "Customize and add Masala Dosa" [ref=e349]: + Add
            - generic [ref=e351]:
              - generic [ref=e352]:
                - heading "Onion Masala Dosa" [level=3] [ref=e354]
                - paragraph [ref=e355]: Dosa · Veg
                - paragraph [ref=e356]: Special Masala Dosa With Onion Filling
              - generic [ref=e357]:
                - generic [ref=e358]: ₹170
                - button "Customize and add Onion Masala Dosa" [ref=e359]: + Add
            - generic [ref=e361]:
              - generic [ref=e362]:
                - heading "Mysore Masala Dosa" [level=3] [ref=e364]
                - paragraph [ref=e365]: Dosa · Veg, Spicy
                - paragraph [ref=e366]: Crispy Mysore Dosa With Potato Filling
              - generic [ref=e367]:
                - generic [ref=e368]: ₹170
                - button "Customize and add Mysore Masala Dosa" [ref=e369]: + Add
            - generic [ref=e371]:
              - generic [ref=e372]:
                - heading "Nilgiri Masala Dosa" [level=3] [ref=e374]
                - paragraph [ref=e375]: Dosa · Veg, Jain
                - paragraph [ref=e376]: A Dosa With Refreshing Twist Of Mint
              - generic [ref=e377]:
                - generic [ref=e378]: ₹170
                - button "Customize and add Nilgiri Masala Dosa" [ref=e379]: + Add
            - generic [ref=e381]:
              - generic [ref=e382]:
                - heading "Cheese Masala Dosa" [level=3] [ref=e384]
                - paragraph [ref=e385]: Dosa · Veg, Jain
                - paragraph [ref=e386]: A Masala Dosa Loaded With Cheese
              - generic [ref=e387]:
                - generic [ref=e388]: ₹190
                - button "Customize and add Cheese Masala Dosa" [ref=e389]: + Add
            - generic [ref=e391]:
              - generic [ref=e392]:
                - heading "Benne Dosa" [level=3] [ref=e394]
                - paragraph [ref=e395]: Dosa · Veg, Jain
                - paragraph [ref=e396]: Soft, buttery dosa cooked to golden perfection with a rich aroma of pure butter.
              - generic [ref=e397]:
                - generic [ref=e398]: ₹220
                - button "Customize and add Benne Dosa" [ref=e399]: + Add
            - generic [ref=e401]:
              - generic [ref=e402]:
                - heading "Ghee Podi Plain Dosa" [level=3] [ref=e404]
                - paragraph [ref=e405]: Dosa · Veg, Jain
                - paragraph [ref=e406]: Crispy Dosa Roasted In Ghee with Sprinkled Podi Masala
              - generic [ref=e407]:
                - generic [ref=e408]: ₹180
                - button "Customize and add Ghee Podi Plain Dosa" [ref=e409]: + Add
            - generic [ref=e411]:
              - generic [ref=e412]:
                - heading "Ghee Podi Masala Dosa" [level=3] [ref=e414]
                - paragraph [ref=e415]: Dosa · Veg, Chef Special, Jain
                - paragraph [ref=e416]: Crispy Masala Dosa Roasted In Ghee with Sprinkled Podi Masala
              - generic [ref=e417]:
                - generic [ref=e418]: ₹210
                - button "Customize and add Ghee Podi Masala Dosa" [ref=e419]: + Add
            - generic [ref=e421]:
              - generic [ref=e422]:
                - heading "Chettinad Spicy Dosa" [level=3] [ref=e424]
                - paragraph [ref=e425]: Dosa · Veg, Spicy
                - paragraph [ref=e426]: A Crispy Dosa Brimming With A Spicy Mix of Fresh Vegetables Filling
              - generic [ref=e427]:
                - generic [ref=e428]: ₹220
                - button "Customize and add Chettinad Spicy Dosa" [ref=e429]: + Add
            - generic [ref=e431]:
              - generic [ref=e432]:
                - heading "Keerai Cheese Garlic Dosa" [level=3] [ref=e434]
                - paragraph [ref=e435]: Dosa · Veg
                - paragraph [ref=e436]: A Spinach And Cheese Dosa With A Hint of Garlic
              - generic [ref=e437]:
                - generic [ref=e438]: ₹220
                - button "Customize and add Keerai Cheese Garlic Dosa" [ref=e439]: + Add
            - generic [ref=e441]:
              - generic [ref=e442]:
                - heading "Achari Onion Dosa" [level=3] [ref=e444]
                - paragraph [ref=e445]: Dosa · Veg
                - paragraph [ref=e446]: Savor The Pickle Infused Onion Dosa
              - generic [ref=e447]:
                - generic [ref=e448]: ₹220
                - button "Customize and add Achari Onion Dosa" [ref=e449]: + Add
            - generic [ref=e451]:
              - img "Giant Delight Dosa" [ref=e452]
              - generic [ref=e453]:
                - heading "Giant Delight Dosa" [level=3] [ref=e455]
                - paragraph [ref=e456]: Dosa · Veg, Jain
                - paragraph [ref=e457]: Big Crispy Plain Dosa
              - generic [ref=e458]:
                - generic [ref=e459]: ₹300
                - button "Customize and add Giant Delight Dosa" [ref=e460]: + Add
            - generic [ref=e462]:
              - generic [ref=e463]:
                - heading "Majestic Karara Dosa - 4 Feet Long" [level=3] [ref=e465]
                - paragraph [ref=e466]: Dosa · Veg, Chef Special, Jain, Sharing
                - paragraph [ref=e467]: Grand Culinary Experience With Our Big Majestic Masala Dosa
              - generic [ref=e468]:
                - generic [ref=e469]: ₹1200
                - button "Customize and add Majestic Karara Dosa - 4 Feet Long" [ref=e470]: + Add
        - generic [ref=e471]:
          - generic [ref=e472]:
            - heading "Rava Dosa" [level=3] [ref=e473]
            - generic [ref=e474]: 9 items
          - generic [ref=e475]:
            - generic [ref=e477]:
              - img "Rava Plain Dosa" [ref=e478]
              - generic [ref=e479]:
                - heading "Rava Plain Dosa" [level=3] [ref=e481]
                - paragraph [ref=e482]: Rava Dosa · Veg, Jain
                - paragraph [ref=e483]: Savor The Simplicity Of Classic Crispy Rava Dosa Served With Chutney & Sambhar
              - generic [ref=e484]:
                - generic [ref=e485]: ₹200
                - button "Customize and add Rava Plain Dosa" [ref=e486]: + Add
            - generic [ref=e488]:
              - generic [ref=e489]:
                - heading "Rava Masala Dosa" [level=3] [ref=e491]
                - paragraph [ref=e492]: Rava Dosa · Veg, Jain
                - paragraph [ref=e493]: Crispy Rava Dosa with Potato Masala Filling Served With Chutney & Sambhar
              - generic [ref=e494]:
                - generic [ref=e495]: ₹220
                - button "Customize and add Rava Masala Dosa" [ref=e496]: + Add
            - generic [ref=e498]:
              - generic [ref=e499]:
                - heading "Onion / Capsicum Rava Dosa" [level=3] [ref=e501]
                - paragraph [ref=e502]: Rava Dosa · Veg
                - paragraph [ref=e503]: Rava Dosa With A Delicious Layer of Onions / Capsicum
                - paragraph [ref=e504]: "Topping Choice: Capsicum / Onion"
              - generic [ref=e505]:
                - generic [ref=e506]: ₹220
                - button "Customize and add Onion / Capsicum Rava Dosa" [ref=e507]: + Add
            - generic [ref=e509]:
              - generic [ref=e510]:
                - heading "Onion / Capsicum Rava Masala Dosa" [level=3] [ref=e512]
                - paragraph [ref=e513]: Rava Dosa · Veg
                - paragraph [ref=e514]: Rava Dosa With Finely Chopped Onions / Capsicum Blended Into The Layer.
                - paragraph [ref=e515]: "Topping Choice: Capsicum / Onion"
              - generic [ref=e516]:
                - generic [ref=e517]: ₹240
                - button "Customize and add Onion / Capsicum Rava Masala Dosa" [ref=e518]: + Add
            - generic [ref=e520]:
              - generic [ref=e521]:
                - heading "Udipi Rava Dosa" [level=3] [ref=e523]
                - paragraph [ref=e524]: Rava Dosa · Veg, Jain
                - paragraph [ref=e525]: A Rava Dosa With Fresh Grated Carrot And Beet In The Layer
              - generic [ref=e526]:
                - generic [ref=e527]: ₹220
                - button "Customize and add Udipi Rava Dosa" [ref=e528]: + Add
            - generic [ref=e530]:
              - generic [ref=e531]:
                - heading "Udipi Rava Masala Dosa" [level=3] [ref=e533]
                - paragraph [ref=e534]: Rava Dosa · Veg, Jain
                - paragraph [ref=e535]: A Delicious Udipi Rava Dosa with Potato Filling
              - generic [ref=e536]:
                - generic [ref=e537]: ₹240
                - button "Customize and add Udipi Rava Masala Dosa" [ref=e538]: + Add
            - generic [ref=e540]:
              - generic [ref=e541]:
                - heading "Kanchipuram Achari Rava" [level=3] [ref=e543]
                - paragraph [ref=e544]: Rava Dosa · Veg, Chef Special
                - paragraph [ref=e545]: The Deliciously Tangy And Spiced Pickle Rava Dosa
              - generic [ref=e546]:
                - generic [ref=e547]: ₹290
                - button "Customize and add Kanchipuram Achari Rava" [ref=e548]: + Add
            - generic [ref=e550]:
              - generic [ref=e551]:
                - heading "Ghee Podi Rava Plain Dosa" [level=3] [ref=e553]
                - paragraph [ref=e554]: Rava Dosa · Veg, Jain
                - paragraph [ref=e555]: Savor The Aroma Of Ghee-Roasted Rava Dosa Sprinkled With Flavorful Podi, Served With Chutney & Sambhar
              - generic [ref=e556]:
                - generic [ref=e557]: ₹250
                - button "Customize and add Ghee Podi Rava Plain Dosa" [ref=e558]: + Add
            - generic [ref=e560]:
              - generic [ref=e561]:
                - heading "Ghee Podi Rava Masala Dosa" [level=3] [ref=e563]
                - paragraph [ref=e564]: Rava Dosa · Veg, Jain
                - paragraph [ref=e565]: Crispy Rava Dosa infused with aromatic Ghee & Spicy Podi, stuffed with Potato Masala Filling. Served with Chutney & Sambhar.
              - generic [ref=e566]:
                - generic [ref=e567]: ₹270
                - button "Customize and add Ghee Podi Rava Masala Dosa" [ref=e568]: + Add
        - generic [ref=e569]:
          - generic [ref=e570]:
            - heading "Ayyoo Dosa" [level=3] [ref=e571]
            - generic [ref=e572]: 12 items
          - generic [ref=e573]:
            - generic [ref=e575]:
              - generic [ref=e576]:
                - heading "Peri Peri Dosa" [level=3] [ref=e578]
                - paragraph [ref=e579]: Ayyoo Dosa · Veg, Spicy
                - paragraph [ref=e580]: A Crispy Dosa Infused With The Flavours of Spicy Peri Peri.
              - generic [ref=e581]:
                - generic [ref=e582]: ₹170
                - button "Customize and add Peri Peri Dosa" [ref=e583]: + Add
            - generic [ref=e585]:
              - generic [ref=e586]:
                - heading "Cheese Peri Peri Dosa" [level=3] [ref=e588]
                - paragraph [ref=e589]: Ayyoo Dosa · Veg
                - paragraph [ref=e590]: Spicy Peri Peri Dosa Topped With Melted Cheese
              - generic [ref=e591]:
                - generic [ref=e592]: ₹210
                - button "Customize and add Cheese Peri Peri Dosa" [ref=e593]: + Add
            - generic [ref=e595]:
              - generic [ref=e596]:
                - heading "Surti Mysore Dosa" [level=3] [ref=e598]
                - paragraph [ref=e599]: Ayyoo Dosa · Veg
                - paragraph [ref=e600]: Savor The Rich And Spicy Surti Mysore Dosa
              - generic [ref=e601]:
                - generic [ref=e602]: ₹230
                - button "Customize and add Surti Mysore Dosa" [ref=e603]: + Add
            - generic [ref=e605]:
              - generic [ref=e606]:
                - heading "Cheese Corn Dosa" [level=3] [ref=e608]
                - paragraph [ref=e609]: Ayyoo Dosa · Veg, Jain
                - paragraph [ref=e610]: Classic Cheese Corn Dosa
              - generic [ref=e611]:
                - generic [ref=e612]: ₹230
                - button "Customize and add Cheese Corn Dosa" [ref=e613]: + Add
            - generic [ref=e615]:
              - generic [ref=e616]:
                - heading "Spring Dosa" [level=3] [ref=e618]
                - paragraph [ref=e619]: Ayyoo Dosa · Veg
                - paragraph [ref=e620]: Delicious Dosa Featuring A Flavorful Vegetable Stuffing
              - generic [ref=e621]:
                - generic [ref=e622]: ₹280
                - button "Customize and add Spring Dosa" [ref=e623]: + Add
            - generic [ref=e625]:
              - generic [ref=e626]:
                - heading "Schezwan Dosa" [level=3] [ref=e628]
                - paragraph [ref=e629]: Ayyoo Dosa · Veg, Spicy
                - paragraph [ref=e630]: Experience The Fusion of South Indian Dosa With A Chinese Twist
              - generic [ref=e631]:
                - generic [ref=e632]: ₹280
                - button "Customize and add Schezwan Dosa" [ref=e633]: + Add
            - generic [ref=e635]:
              - generic [ref=e636]:
                - heading "Paneer Dosa" [level=3] [ref=e638]
                - paragraph [ref=e639]: Ayyoo Dosa · Veg, Jain
                - paragraph [ref=e640]: Crispy Dosa Stuffed With Bhurji Paneer
              - generic [ref=e641]:
                - generic [ref=e642]: ₹290
                - button "Customize and add Paneer Dosa" [ref=e643]: + Add
            - generic [ref=e645]:
              - generic [ref=e646]:
                - heading "Pizza Dosa" [level=3] [ref=e648]
                - paragraph [ref=e649]: Ayyoo Dosa · Veg
                - paragraph [ref=e650]: Crispy Dosa with Pizza Style Stuffing
              - generic [ref=e651]:
                - generic [ref=e652]: ₹290
                - button "Customize and add Pizza Dosa" [ref=e653]: + Add
            - generic [ref=e655]:
              - img "Jinny Roll Dosa" [ref=e656]
              - generic [ref=e657]:
                - heading "Jinny Roll Dosa" [level=3] [ref=e659]
                - paragraph [ref=e660]: Ayyoo Dosa · Veg, Chef Special
                - paragraph [ref=e661]: Savor The Unique Taste of Jinny Roll Dosa.
              - generic [ref=e662]:
                - generic [ref=e663]: ₹320
                - button "Customize and add Jinny Roll Dosa" [ref=e664]: + Add
            - generic [ref=e666]:
              - generic [ref=e667]:
                - heading "Palak Paneer" [level=3] [ref=e669]
                - paragraph [ref=e670]: Ayyoo Dosa · Veg, Chef Special
                - paragraph [ref=e671]: Delicious Dosa Filled With Creamy Palak Paneer
              - generic [ref=e672]:
                - generic [ref=e673]: ₹340
                - button "Customize and add Palak Paneer" [ref=e674]: + Add
            - generic [ref=e676]:
              - generic [ref=e677]:
                - heading "Dosa Platter" [level=3] [ref=e679]
                - paragraph [ref=e680]: Ayyoo Dosa · Veg, Jain, Combination
                - paragraph [ref=e681]: Platter Containing Mini Version of Paneer / Spring / Ghee Podi Masala Dosa
              - generic [ref=e682]:
                - generic [ref=e683]: ₹320
                - button "Customize and add Dosa Platter" [ref=e684]: + Add
            - generic [ref=e686]:
              - generic [ref=e687]:
                - heading "Matka Dosa" [level=3] [ref=e689]
                - paragraph [ref=e690]: Ayyoo Dosa · Veg, Chef Special
                - paragraph [ref=e691]: Traditional Matka Dosa, Served In Its Unique Style
              - generic [ref=e692]:
                - generic [ref=e693]: ₹360
                - button "Customize and add Matka Dosa" [ref=e694]: + Add
        - generic [ref=e695]:
          - generic [ref=e696]:
            - heading "Vada" [level=3] [ref=e697]
            - generic [ref=e698]: 3 items
          - generic [ref=e699]:
            - generic [ref=e701]:
              - img "Medu Vada" [ref=e702]
              - generic [ref=e703]:
                - heading "Medu Vada" [level=3] [ref=e705]
                - paragraph [ref=e706]: Vada · Veg, Jain
                - paragraph [ref=e707]: Deep Fried Lentil Doughnuts
              - generic [ref=e708]:
                - generic [ref=e709]: ₹160
                - button "Customize and add Medu Vada" [ref=e710]: + Add
            - generic [ref=e712]:
              - generic [ref=e713]:
                - heading "Rasam Vada" [level=3] [ref=e715]
                - paragraph [ref=e716]: Vada · Veg, Jain
                - paragraph [ref=e717]: Vada Dipped In Rasam
              - generic [ref=e718]:
                - generic [ref=e719]: ₹180
                - button "Customize and add Rasam Vada" [ref=e720]: + Add
            - generic [ref=e722]:
              - generic [ref=e723]:
                - heading "Thayir Vada" [level=3] [ref=e725]
                - paragraph [ref=e726]: Vada · Veg, Jain
                - paragraph [ref=e727]: Vada Dipped in Sweet Curd Dressed with Dry Fruits
              - generic [ref=e728]:
                - generic [ref=e729]: ₹180
                - button "Customize and add Thayir Vada" [ref=e730]: + Add
        - generic [ref=e731]:
          - generic [ref=e732]:
            - heading "Uthappa" [level=3] [ref=e733]
            - generic [ref=e734]: 7 items
          - generic [ref=e735]:
            - generic [ref=e737]:
              - generic [ref=e738]:
                - heading "Double Roast Plain" [level=3] [ref=e740]
                - paragraph [ref=e741]: Uthappa · Veg, Jain
                - paragraph [ref=e742]: Double Roasted Plain For An Extra Crispy Uthappa.
              - generic [ref=e743]:
                - generic [ref=e744]: ₹190
                - button "Customize and add Double Roast Plain" [ref=e745]: + Add
            - generic [ref=e747]:
              - generic [ref=e748]:
                - heading "Double Roast Topping" [level=3] [ref=e750]
                - paragraph [ref=e751]: Uthappa · Veg
                - paragraph [ref=e752]: Onion / Tomato / Carrot / Beet / Capsicum / Green Chilli / Mix
                - paragraph [ref=e753]: "Topping Choice: Beet / Capsicum / Carrot / Green Chilli / Mix / Onion / Tomato"
              - generic [ref=e754]:
                - generic [ref=e755]: ₹270
                - button "Customize and add Double Roast Topping" [ref=e756]: + Add
            - generic [ref=e758]:
              - generic [ref=e759]:
                - heading "Podi Double Roast Plain" [level=3] [ref=e761]
                - paragraph [ref=e762]: Uthappa · Veg, Jain
                - paragraph [ref=e763]: A Spicy And Crispy Double-Roasted Plain Dosa, Infused With Podi
              - generic [ref=e764]:
                - generic [ref=e765]: ₹220
                - button "Customize and add Podi Double Roast Plain" [ref=e766]: + Add
            - generic [ref=e768]:
              - generic [ref=e769]:
                - heading "Cheese Chilly Uthappa" [level=3] [ref=e771]
                - paragraph [ref=e772]: Uthappa · Veg, Spicy, Jain
                - paragraph [ref=e773]: Enjoy An Uthappa Overflowing With Melted Cheese
              - generic [ref=e774]:
                - generic [ref=e775]: ₹260
                - button "Customize and add Cheese Chilly Uthappa" [ref=e776]: + Add
            - generic [ref=e778]:
              - generic [ref=e779]:
                - heading "Tomato Corn Jain Uthappa" [level=3] [ref=e781]
                - paragraph [ref=e782]: Uthappa · Veg, Jain
                - paragraph [ref=e783]: Delicious Tomato Corn Uthappa, Prepared In Jain Style
              - generic [ref=e784]:
                - generic [ref=e785]: ₹260
                - button "Customize and add Tomato Corn Jain Uthappa" [ref=e786]: + Add
            - generic [ref=e788]:
              - generic [ref=e789]:
                - heading "Panchavarna Uthappa" [level=3] [ref=e791]
                - paragraph [ref=e792]: Uthappa · Veg, Combination
                - paragraph [ref=e793]: Savor A Delightful Mix Of Five Different Uthappa
              - generic [ref=e794]:
                - generic [ref=e795]: ₹320
                - button "Customize and add Panchavarna Uthappa" [ref=e796]: + Add
            - generic [ref=e798]:
              - generic [ref=e799]:
                - heading "Paneer Uthappa" [level=3] [ref=e801]
                - paragraph [ref=e802]: Uthappa · Veg, Chef Special, Jain
                - paragraph [ref=e803]: Delicious Uthappa Topped With Paneer.
              - generic [ref=e804]:
                - generic [ref=e805]: ₹320
                - button "Customize and add Paneer Uthappa" [ref=e806]: + Add
        - generic [ref=e807]:
          - generic [ref=e808]:
            - heading "Sadam (Rice)" [level=3] [ref=e809]
            - generic [ref=e810]: 6 items
          - generic [ref=e811]:
            - generic [ref=e813]:
              - generic [ref=e814]:
                - heading "Steamed Rice with Rasam or Sambhar" [level=3] [ref=e816]
                - paragraph [ref=e817]: Sadam (Rice) · Veg
                - paragraph [ref=e818]: Enjoy Comforting Plain Rice With Flavorful Rasam or Sambhar
                - paragraph [ref=e819]: "Accompaniment Choice: Rasam / Sambhar"
              - generic [ref=e820]:
                - generic [ref=e821]: ₹180
                - button "Customize and add Steamed Rice with Rasam or Sambhar" [ref=e822]: + Add
            - generic [ref=e824]:
              - img "Thayir Sadam" [ref=e825]
              - generic [ref=e826]:
                - heading "Thayir Sadam" [level=3] [ref=e828]
                - paragraph [ref=e829]: Sadam (Rice) · Veg, Jain
                - paragraph [ref=e830]: Savor The Rich, Distinct Flavors of Curd Rice.
              - generic [ref=e831]:
                - generic [ref=e832]: ₹220
                - button "Customize and add Thayir Sadam" [ref=e833]: + Add
            - generic [ref=e835]:
              - generic [ref=e836]:
                - heading "Lemon Rice" [level=3] [ref=e838]
                - paragraph [ref=e839]: Sadam (Rice) · Veg, Jain
                - paragraph [ref=e840]: Fresh And Tangy Lemon Rice For A Refreshing Twist
              - generic [ref=e841]:
                - generic [ref=e842]: ₹240
                - button "Customize and add Lemon Rice" [ref=e843]: + Add
            - generic [ref=e845]:
              - generic [ref=e846]:
                - heading "Bisi Bela Bhatt" [level=3] [ref=e848]
                - paragraph [ref=e849]: Sadam (Rice) · Veg, Chef Special, Spicy
                - paragraph [ref=e850]: Fragrant Coconut Rice And Lentils Complemented With Crispy Appalam
              - generic [ref=e851]:
                - generic [ref=e852]: ₹280
                - button "Customize and add Bisi Bela Bhatt" [ref=e853]: + Add
            - generic [ref=e855]:
              - img "Vegetable Pulao" [ref=e856]
              - generic [ref=e857]:
                - heading "Vegetable Pulao" [level=3] [ref=e859]
                - paragraph [ref=e860]: Sadam (Rice) · Veg, Jain
                - paragraph [ref=e861]: Delicious Vegetable Pulao Brimming With Garden Fresh Vegetables
              - generic [ref=e862]:
                - generic [ref=e863]: ₹250
                - button "Customize and add Vegetable Pulao" [ref=e864]: + Add
            - generic [ref=e866]:
              - generic [ref=e867]:
                - heading "Cheese Pulao" [level=3] [ref=e869]
                - paragraph [ref=e870]: Sadam (Rice) · Veg, Jain
                - paragraph [ref=e871]: Delicious Pulao With A Layer of Cheese
              - generic [ref=e872]:
                - generic [ref=e873]: ₹290
                - button "Customize and add Cheese Pulao" [ref=e874]: + Add
        - generic [ref=e875]:
          - generic [ref=e876]:
            - heading "Parotta" [level=3] [ref=e877]
            - generic [ref=e878]: 2 items
          - generic [ref=e879]:
            - generic [ref=e881]:
              - generic [ref=e882]:
                - heading "Malabari Parotta with Kurma" [level=3] [ref=e884]
                - paragraph [ref=e885]: Parotta · Veg, Jain
                - paragraph [ref=e886]: Mix Veg. Gravy Sabji Served With Parotta
              - generic [ref=e887]:
                - generic [ref=e888]: ₹280
                - button "Customize and add Malabari Parotta with Kurma" [ref=e889]: + Add
            - generic [ref=e891]:
              - generic [ref=e892]:
                - heading "Extra Parotta" [level=3] [ref=e894]
                - paragraph [ref=e895]: Parotta · Veg
                - paragraph [ref=e896]: Additional Malabari Parotta
              - generic [ref=e897]:
                - generic [ref=e898]: ₹60
                - button "Customize and add Extra Parotta" [ref=e899]: + Add
        - generic [ref=e900]:
          - generic [ref=e901]:
            - heading "Papadam" [level=3] [ref=e902]
            - generic [ref=e903]: 3 items
          - generic [ref=e904]:
            - generic [ref=e906]:
              - generic [ref=e907]:
                - heading "Appalam" [level=3] [ref=e909]
                - paragraph [ref=e910]: Papadam · Veg, Jain
                - paragraph [ref=e911]: Tradition South Indian Papad
              - generic [ref=e912]:
                - generic [ref=e913]: ₹40
                - button "Customize and add Appalam" [ref=e914]: + Add
            - generic [ref=e916]:
              - generic [ref=e917]:
                - heading "Fry / Roasted Papad" [level=3] [ref=e919]
                - paragraph [ref=e920]: Papadam · Veg, Jain
                - paragraph [ref=e921]: Lentil Crisp To A Accompany Your Meal
                - paragraph [ref=e922]: "Preparation: Fry / Roasted"
              - generic [ref=e923]:
                - generic [ref=e924]: ₹30
                - button "Customize and add Fry / Roasted Papad" [ref=e925]: + Add
            - generic [ref=e927]:
              - generic [ref=e928]:
                - heading "Masala Papad" [level=3] [ref=e930]
                - paragraph [ref=e931]: Papadam · Veg, Jain
                - paragraph [ref=e932]: Savor The Blend of Fresh Vegetables And Spices In Every Bite
              - generic [ref=e933]:
                - generic [ref=e934]: ₹60
                - button "Customize and add Masala Papad" [ref=e935]: + Add
        - generic [ref=e936]:
          - generic [ref=e937]:
            - heading "Anna Thoda Extraa" [level=3] [ref=e938]
            - generic [ref=e939]: 4 items
          - generic [ref=e940]:
            - generic [ref=e942]:
              - generic [ref=e943]:
                - heading "Butter" [level=3] [ref=e945]
                - paragraph [ref=e946]: Anna Thoda Extraa · Veg
                - paragraph [ref=e947]: Add-on extra butter
              - generic [ref=e948]:
                - generic [ref=e949]: ₹25
                - button "Customize and add Butter" [ref=e950]: + Add
            - generic [ref=e952]:
              - generic [ref=e953]:
                - heading "Cheese" [level=3] [ref=e955]
                - paragraph [ref=e956]: Anna Thoda Extraa · Veg
                - paragraph [ref=e957]: Add-on extra cheese
              - generic [ref=e958]:
                - generic [ref=e959]: ₹40
                - button "Customize and add Cheese" [ref=e960]: + Add
            - generic [ref=e962]:
              - generic [ref=e963]:
                - heading "Ghee" [level=3] [ref=e965]
                - paragraph [ref=e966]: Anna Thoda Extraa · Veg
                - paragraph [ref=e967]: Add-on extra ghee
              - generic [ref=e968]:
                - generic [ref=e969]: ₹50
                - button "Customize and add Ghee" [ref=e970]: + Add
            - generic [ref=e972]:
              - generic [ref=e973]:
                - heading "Raita" [level=3] [ref=e975]
                - paragraph [ref=e976]: Anna Thoda Extraa · Veg
                - paragraph [ref=e977]: Add-on extra raita
              - generic [ref=e978]:
                - generic [ref=e979]: ₹60
                - button "Customize and add Raita" [ref=e980]: + Add
        - generic [ref=e981]:
          - generic [ref=e982]:
            - heading "Dessertam" [level=3] [ref=e983]
            - generic [ref=e984]: 4 items
          - generic [ref=e985]:
            - generic [ref=e987]:
              - generic [ref=e988]:
                - heading "Payasam" [level=3] [ref=e990]
                - paragraph [ref=e991]: Dessertam · Veg
                - paragraph [ref=e992]: Made With Rice, Coconut, And A Hint of Cardamom
              - generic [ref=e993]:
                - generic [ref=e994]: ₹180
                - button "Customize and add Payasam" [ref=e995]: + Add
            - generic [ref=e997]:
              - img "Kesari Halwa" [ref=e998]
              - generic [ref=e999]:
                - heading "Kesari Halwa" [level=3] [ref=e1001]
                - paragraph [ref=e1002]: Dessertam · Veg
                - paragraph [ref=e1003]: Crafted With Semolina, Ghee, Cashews, And A Saffron Infusion
              - generic [ref=e1004]:
                - generic [ref=e1005]: ₹230
                - button "Customize and add Kesari Halwa" [ref=e1006]: + Add
            - generic [ref=e1008]:
              - img "Sizzling Brownie" [ref=e1009]
              - generic [ref=e1010]:
                - heading "Sizzling Brownie" [level=3] [ref=e1012]
                - paragraph [ref=e1013]: Dessertam · Veg
                - paragraph [ref=e1014]: Blended With Melted Chocolate, Fresh Butter, And Pure Vanilla
              - generic [ref=e1015]:
                - generic [ref=e1016]: ₹230
                - button "Customize and add Sizzling Brownie" [ref=e1017]: + Add
            - generic [ref=e1019]:
              - generic [ref=e1020]:
                - heading "Cassatta Icecream" [level=3] [ref=e1022]
                - paragraph [ref=e1023]: Dessertam · Veg
                - paragraph [ref=e1024]: A Delightful Mix of Cream, Chocolate, And Fresh Fruit
              - generic [ref=e1025]:
                - generic [ref=e1026]: ₹90
                - button "Customize and add Cassatta Icecream" [ref=e1027]: + Add
        - generic [ref=e1028]:
          - generic [ref=e1029]:
            - heading "Authentic Beverages" [level=3] [ref=e1030]
            - generic [ref=e1031]: 8 items
          - generic [ref=e1032]:
            - generic [ref=e1034]:
              - generic [ref=e1035]:
                - heading "Neer Mor / Butter Milk" [level=3] [ref=e1037]
                - paragraph [ref=e1038]: Authentic Beverages · Veg
                - paragraph [ref=e1039]: Made With Fresh Buttermilk And A Touch of Salt
              - generic [ref=e1040]:
                - generic [ref=e1041]: ₹60
                - button "Customize and add Neer Mor / Butter Milk" [ref=e1042]: + Add
            - generic [ref=e1044]:
              - generic [ref=e1045]:
                - heading "Ginger Tea" [level=3] [ref=e1047]
                - paragraph [ref=e1048]: Authentic Beverages · Veg
                - paragraph [ref=e1049]: Ginger And Tea Leaves Perfectly Blended For Wellness
              - generic [ref=e1050]:
                - generic [ref=e1051]: ₹80
                - button "Customize and add Ginger Tea" [ref=e1052]: + Add
            - generic [ref=e1054]:
              - img "South Indian Filter Coffee" [ref=e1055]
              - generic [ref=e1056]:
                - heading "South Indian Filter Coffee" [level=3] [ref=e1058]
                - paragraph [ref=e1059]: Authentic Beverages · Veg
                - paragraph [ref=e1060]: Combining Quality Coffee Beans And A Classic Filter Process
              - generic [ref=e1061]:
                - generic [ref=e1062]: ₹80
                - button "Customize and add South Indian Filter Coffee" [ref=e1063]: + Add
            - generic [ref=e1065]:
              - generic [ref=e1066]:
                - heading "Bournvita Hot / Cold" [level=3] [ref=e1068]
                - paragraph [ref=e1069]: Authentic Beverages · Veg
                - paragraph [ref=e1070]: Cream Milk Blended with Bournvita
                - paragraph [ref=e1071]: "Serving Temperature: Cold / Hot"
              - generic [ref=e1072]:
                - generic [ref=e1073]: ₹120
                - button "Customize and add Bournvita Hot / Cold" [ref=e1074]: + Add
            - generic [ref=e1076]:
              - img "Sweet Lassi" [ref=e1077]
              - generic [ref=e1078]:
                - heading "Sweet Lassi" [level=3] [ref=e1080]
                - paragraph [ref=e1081]: Authentic Beverages · Veg
                - paragraph [ref=e1082]: A Creamy, Frothy, Refreshing Drink Made With Curd And Sugar
              - generic [ref=e1083]:
                - generic [ref=e1084]: ₹120
                - button "Customize and add Sweet Lassi" [ref=e1085]: + Add
            - generic [ref=e1087]:
              - generic [ref=e1088]:
                - heading "Mango Lassi" [level=3] [ref=e1090]
                - paragraph [ref=e1091]: Authentic Beverages · Veg
                - paragraph [ref=e1092]: A Creamy, Frothy, Refreshing Drink Made With Mango, Curd And Sugar
              - generic [ref=e1093]:
                - generic [ref=e1094]: ₹150
                - button "Customize and add Mango Lassi" [ref=e1095]: + Add
            - generic [ref=e1097]:
              - img "Coconut Twister" [ref=e1098]
              - generic [ref=e1099]:
                - heading "Coconut Twister" [level=3] [ref=e1101]
                - paragraph [ref=e1102]: Authentic Beverages · Veg
                - paragraph [ref=e1103]: Real Coconut Extract With A Twist of Unique Flavors
              - generic [ref=e1104]:
                - generic [ref=e1105]: ₹150
                - button "Customize and add Coconut Twister" [ref=e1106]: + Add
            - generic [ref=e1108]:
              - generic [ref=e1109]:
                - heading "Cold Coffee" [level=3] [ref=e1111]
                - paragraph [ref=e1112]: Authentic Beverages · Veg
                - paragraph [ref=e1113]: Made With Premium Coffee Beans And Fresh Cold Milk
              - generic [ref=e1114]:
                - generic [ref=e1115]: ₹150
                - button "Customize and add Cold Coffee" [ref=e1116]: + Add
        - generic [ref=e1117]:
          - generic [ref=e1118]:
            - heading "Ayyoo Beverages" [level=3] [ref=e1119]
            - generic [ref=e1120]: 9 items
          - generic [ref=e1121]:
            - generic [ref=e1123]:
              - generic [ref=e1124]:
                - heading "Fresh Lime Soda (Ginger/Sweet/Salty)" [level=3] [ref=e1126]
                - paragraph [ref=e1127]: Ayyoo Beverages · Veg
                - paragraph [ref=e1128]: Lemone Soda Served With Ginger/Sweet and Salty
                - paragraph [ref=e1129]: "Flavor Style: Ginger / Salty / Sweet"
              - generic [ref=e1130]:
                - generic [ref=e1131]: ₹80
                - button "Customize and add Fresh Lime Soda (Ginger/Sweet/Salty)" [ref=e1132]: + Add
            - generic [ref=e1134]:
              - generic [ref=e1135]:
                - heading "Fresh Fruit Juice (Mosambi/Pineapple/Orange)" [level=3] [ref=e1137]
                - paragraph [ref=e1138]: Ayyoo Beverages · Veg
                - paragraph [ref=e1139]: "Pure, Natural & Delicious: Taste The Freshness In Every Sip"
                - paragraph [ref=e1140]: "Juice Flavor: Mosambi / Orange / Pineapple"
              - generic [ref=e1141]:
                - generic [ref=e1142]: ₹140
                - button "Customize and add Fresh Fruit Juice (Mosambi/Pineapple/Orange)" [ref=e1143]: + Add
            - generic [ref=e1145]:
              - generic [ref=e1146]:
                - heading "Mint Mojito" [level=3] [ref=e1148]
                - paragraph [ref=e1149]: Ayyoo Beverages · Veg
                - paragraph [ref=e1150]: Minty Fresh And Oh-So-Cool
              - generic [ref=e1151]:
                - generic [ref=e1152]: ₹150
                - button "Customize and add Mint Mojito" [ref=e1153]: + Add
            - generic [ref=e1155]:
              - generic [ref=e1156]:
                - heading "Pinacollada" [level=3] [ref=e1158]
                - paragraph [ref=e1159]: Ayyoo Beverages · Veg
                - paragraph [ref=e1160]: A Tropical Twist For Your Refreshing Moment
              - generic [ref=e1161]:
                - generic [ref=e1162]: ₹150
                - button "Customize and add Pinacollada" [ref=e1163]: + Add
            - generic [ref=e1165]:
              - generic [ref=e1166]:
                - heading "Fruit Punch" [level=3] [ref=e1168]
                - paragraph [ref=e1169]: Ayyoo Beverages · Veg
                - paragraph [ref=e1170]: Squeeze the Day with Our Deliciously Fresh Fruit Punch
              - generic [ref=e1171]:
                - generic [ref=e1172]: ₹150
                - button "Customize and add Fruit Punch" [ref=e1173]: + Add
            - generic [ref=e1175]:
              - generic [ref=e1176]:
                - heading "Lemon Lichi" [level=3] [ref=e1178]
                - paragraph [ref=e1179]: Ayyoo Beverages · Veg
                - paragraph [ref=e1180]: Lichi Drink With Zest Of Lemone
              - generic [ref=e1181]:
                - generic [ref=e1182]: ₹150
                - button "Customize and add Lemon Lichi" [ref=e1183]: + Add
            - generic [ref=e1185]:
              - generic [ref=e1186]:
                - heading "Blue Sea Surfer" [level=3] [ref=e1188]
                - paragraph [ref=e1189]: Ayyoo Beverages · Veg
                - paragraph [ref=e1190]: Cool And Fresh With Blue Sea Surfer
              - generic [ref=e1191]:
                - generic [ref=e1192]: ₹150
                - button "Customize and add Blue Sea Surfer" [ref=e1193]: + Add
            - generic [ref=e1195]:
              - generic [ref=e1196]:
                - generic [ref=e1197]:
                  - heading "Aerated Soft Drinks" [level=3] [ref=e1198]
                  - generic [ref=e1199]: Ask staff for price
                - paragraph [ref=e1201]: Ayyoo Beverages · Veg
                - paragraph [ref=e1202]: Listed at M.R.P. in source menu — owner price configuration required before ordering.
              - generic [ref=e1203]: MRP
            - generic [ref=e1206]:
              - generic [ref=e1207]:
                - generic [ref=e1208]:
                  - heading "Bottled Water" [level=3] [ref=e1209]
                  - generic [ref=e1210]: Ask staff for price
                - paragraph [ref=e1212]: Ayyoo Beverages · Veg
                - paragraph [ref=e1213]: Listed at M.R.P. in source menu — owner price configuration required before ordering.
              - generic [ref=e1214]: MRP
    - generic [ref=e1216]: Menu prices exclude 5% demo tax.
```

# Test source

```ts
  1   | /**
  2   |  * M3B CP05, CP03-F-01 on the real staff screens: an order from a phone nobody ever verified, left over from before Start
  3   |  * Ordering. Staff are led to reject it first and to POS only after the server has the outcome on record.
  4   |  * Every test needs its own fresh, disposable, seeded database.
  5   |  */
  6   | import { execFileSync } from 'node:child_process';
  7   | import path from 'node:path';
  8   | import { expect, test, type Browser, type Page } from '@playwright/test';
  9   | import { historicalOrder, type HistoricalOrder } from './historical-order';
  10  | 
  11  | const need = (name: string) => {
  12  |   const value = process.env[name];
  13  |   if (!value) throw new Error(`${name} is required for the M3B first-order suite`);
  14  |   return value;
  15  | };
  16  | const BASE = need('BASE_URL');
  17  | const CONTAINER = need('M3B_DB_CONTAINER');
  18  | const DB = need('VERIFY_DB_NAME');
  19  | const PASS = need('DEMO_STAFF_PASSWORD');
  20  | const REPORT = need('M3B_REPORT_DIR');
  21  | if (!/^dineflow-m3b-[a-z0-9-]+$/.test(CONTAINER) || !/^dineflow_verify_m3b_[a-z0-9_]+$/.test(DB)) {
  22  |   throw new Error('The M3B first-order suite only runs against its own disposable database');
  23  | }
  24  | const psql = (statement: string) =>
  25  |   execFileSync('docker', ['exec', CONTAINER, 'psql', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-U', 'dineflow', '-d', DB, '-c', statement], { encoding: 'utf8' }).trim();
  26  | const sql = (query: string) => psql(`BEGIN TRANSACTION READ ONLY; ${query}; COMMIT;`);
  27  | /** Orders by status, kitchen tasks, bill lines and bill total of the only visit. */
  28  | const work = () =>
  29  |   sql(`SELECT (SELECT string_agg(source::text || ' ' || decision_status::text, ',' ORDER BY source::text DESC) FROM orders) || ' | ' || (SELECT count(*) FROM kitchen_tasks) || ' | ' || (SELECT count(*) FROM bill_items) || ' | ' || (SELECT total_minor FROM bills)`);
  30  | 
  31  | const problems: string[] = [];
  32  | let visit: string;
  33  | let qr: string;
  34  | let old: HistoricalOrder;
  35  | 
  36  | async function openVisit() {
  37  |   const res = await fetch(`${BASE}/api/v1/auth/login`, {
  38  |     method: 'POST', headers: { 'content-type': 'application/json', origin: BASE }, body: JSON.stringify({ login: 'waiter@ramanam.demo', password: PASS }),
  39  |   });
  40  |   const cookies = res.headers.getSetCookie().map((c) => c.split(';')[0]!);
  41  |   const [id, code] = sql(`SELECT id || '|' || qr_identifier FROM restaurant_tables WHERE table_number = 'T5'`).split('|');
  42  |   qr = code!;
  43  |   const opened = await fetch(`${BASE}/api/v1/staff/sessions`, {
  44  |     method: 'POST',
  45  |     headers: { 'content-type': 'application/json', origin: BASE, cookie: cookies.join('; '), 'x-csrf-token': decodeURIComponent(cookies.find((c) => c.startsWith('df_csrf='))!.slice(8)), 'idempotency-key': crypto.randomUUID() },
  46  |     body: JSON.stringify({ tableId: id, guestCount: 2, primaryWaiterId: sql(`SELECT id FROM users WHERE login = 'waiter@ramanam.demo'`) }),
  47  |   });
  48  |   expect(opened.status).toBe(201);
  49  |   return ((await opened.json()) as { id: string }).id;
  50  | }
  51  | async function newPage(browser: Browser, width: number) {
  52  |   const context = await browser.newContext({ viewport: { width, height: 900 } });
  53  |   context.on('weberror', (e) => problems.push(e.error().message));
  54  |   context.on('response', (r) => r.status() >= 500 && problems.push(`${r.status()} ${r.url()}`));
  55  |   return context.newPage();
  56  | }
  57  | /** A second phone presses Start Ordering, which is what strands the older order. */
  58  | async function anotherPhoneStarts(browser: Browser) {
  59  |   const page = await newPage(browser, 390);
  60  |   await page.goto(`${BASE}/guest/table/${qr}`);
  61  |   await page.getByRole('button', { name: 'Start Ordering' }).first().click();
  62  |   await expect(page.getByText(/Verified table access active/).first()).toBeVisible();
  63  |   return page;
  64  | }
  65  | async function inbox(browser: Browser, role = 'waiter') {
  66  |   const page = await newPage(browser, 1280);
  67  |   await page.goto(`${BASE}/ops/login`);
  68  |   await page.getByLabel('Email').fill(`${role}@ramanam.demo`);
  69  |   await page.getByRole('textbox', { name: 'Password' }).fill(PASS);
  70  |   await page.getByRole('button', { name: 'Sign in' }).click();
  71  |   await expect(page).not.toHaveURL(/login/);
  72  |   if (role !== 'waiter') await page.goto(`${BASE}/ops/waiter`);
  73  |   await page.getByRole('button', { name: /^Orders/ }).first().click();
  74  |   await expect(page.getByText(old.displayNumber)).toBeVisible();
  75  |   return page;
  76  | }
  77  | const REJECT_FIRST = /was never verified, so it cannot be accepted\. Reject it first\. Do not enter it in POS until/;
  78  | const NOW_POS = /you can now enter it in POS/;
  79  | async function tryToAccept(staff: Page) {
> 80  |   await expect(staff.getByText(/verify|DF-OLD1/i)).toHaveCount(0);
      |                                                    ^ Error: expect(locator).toHaveCount(expected) failed
  81  |   await staff.getByRole('button', { name: 'Accept order' }).click();
  82  |   await expect(staff.getByText(REJECT_FIRST)).toBeVisible();
  83  |   await expect(staff.getByText(NOW_POS)).toHaveCount(0);
  84  |   expect(work()).toBe('QR PENDING | 0 | 0 | 0');
  85  | }
  86  | async function reject(staff: Page) {
  87  |   await staff.getByRole('button', { name: 'Reject order' }).click();
  88  |   await staff.getByLabel(/Rejection reason/).fill('Phone was never verified');
  89  |   await staff.getByRole('button', { name: 'Confirm reject' }).click();
  90  | }
  91  | async function enterInPos(staff: Page) {
  92  |   await staff.getByRole('button', { name: /^POS\b/ }).first().click();
  93  |   await staff.locator('select').first().selectOption(visit);
  94  |   await staff.getByLabel('Search POS menu').fill('Rasam');
  95  |   await staff.getByRole('button', { name: 'Add Rasam to POS order' }).click();
  96  |   await staff.getByRole('button', { name: 'Confirm & send to kitchen' }).click();
  97  | }
  98  | 
  99  | test.beforeEach(async ({ browser }) => {
  100 |   problems.length = 0;
  101 |   visit = await openVisit();
  102 |   old = historicalOrder(psql, visit);
  103 |   await anotherPhoneStarts(browser);
  104 | });
  105 | test.afterEach(() => expect(problems, 'page errors and server errors').toEqual([]));
  106 | 
  107 | for (const role of ['waiter', 'manager', 'owner']) {
  108 |   test(`@${role} rejects the stranded order, then enters it once in POS`, async ({ browser }) => {
  109 |     const staff = await inbox(browser, role);
  110 |     await tryToAccept(staff);
  111 |     await staff.screenshot({ path: path.join(REPORT, `${role}-guidance.png`), fullPage: true });
  112 |     await reject(staff);
  113 |     await expect(staff.getByText(NOW_POS)).toBeVisible();
  114 |     await expect(staff.getByText(REJECT_FIRST)).toHaveCount(0);
  115 |     expect(work()).toBe('QR REJECTED | 0 | 0 | 0');
  116 |     await staff.screenshot({ path: path.join(REPORT, `${role}-rejected.png`), fullPage: true });
  117 |     await enterInPos(staff);
  118 |     // One Rasam: 16000 + 2.5% + 2.5%. Only the POS order is prepared and charged.
  119 |     await expect.poll(work).toBe('QR REJECTED,POS ACCEPTED | 1 | 1 | 16800');
  120 |     expect(sql(`SELECT o.decision_reason || '|' || u.login FROM orders o JOIN users u ON u.id = o.decided_by_user_id WHERE o.id = '${old.orderId}'`)).toBe(`Phone was never verified|${role}@ramanam.demo`);
  121 |   });
  122 | }
  123 | 
  124 | test('@expired the order runs out while staff are reading: no late rejection, and POS only after that is on record', async ({ browser }) => {
  125 |   const staff = await inbox(browser);
  126 |   await tryToAccept(staff);
  127 |   await staff.getByRole('button', { name: 'Reject order' }).click();
  128 |   await staff.getByLabel(/Rejection reason/).fill('Phone was never verified');
  129 |   psql(`UPDATE orders SET expires_at = now() - interval '1 second' WHERE id = '${old.orderId}'`);
  130 |   // Pressed before the list refreshes, or already gone because it did: either way the server's outcome is shown.
  131 |   await staff.getByRole('button', { name: 'Confirm reject' }).click({ timeout: 3_000 }).catch(() => {});
  132 |   await expect(staff.getByText(new RegExp(`${old.displayNumber} for Table T5 has expired`))).toBeVisible();
  133 |   await expect(staff.getByText(NOW_POS)).toBeVisible();
  134 |   expect(work()).toBe('QR EXPIRED | 0 | 0 | 0');
  135 |   expect(sql(`SELECT count(*) FROM operational_events WHERE event_type = 'order.expired'`)).toBe('1');
  136 | });
  137 | 
  138 | test('@lost the answer to the rejection never arrives: nothing suggests POS until the server is asked again', async ({ browser }) => {
  139 |   const staff = await inbox(browser);
  140 |   await tryToAccept(staff);
  141 |   let cut = false;
  142 |   await staff.route(/\/staff\/orders/, async (route) => {
  143 |     if (route.request().method() === 'POST' && !cut) {
  144 |       cut = true;
  145 |       await route.fetch(); // it did arrive
  146 |       return route.abort();
  147 |     }
  148 |     return cut ? route.abort() : route.continue();
  149 |   });
  150 |   await reject(staff);
  151 |   await expect(staff.getByText('Failed to fetch').first()).toBeVisible();
  152 |   expect(work()).toBe('QR REJECTED | 0 | 0 | 0');
  153 |   await expect(staff.getByText(REJECT_FIRST)).toBeVisible();
  154 |   await expect(staff.getByText(NOW_POS)).toHaveCount(0);
  155 |   await staff.unroute(/\/staff\/orders/);
  156 |   await staff.getByRole('button', { name: 'Refresh' }).click();
  157 |   await expect(staff.getByText(NOW_POS)).toBeVisible();
  158 | });
  159 | 
  160 | test('@widths the guidance is readable at every staff width and works from the keyboard', async ({ browser }) => {
  161 |   const staff = await inbox(browser);
  162 |   await tryToAccept(staff);
  163 |   for (const width of [320, 390, 768, 1024, 1440]) {
  164 |     await staff.setViewportSize({ width, height: 900 });
  165 |     await expect(staff.getByText(REJECT_FIRST)).toBeVisible();
  166 |     expect(await staff.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${width}`).toBe(true);
  167 |     await staff.screenshot({ path: path.join(REPORT, `guidance-${width}.png`), fullPage: true });
  168 |   }
  169 |   await staff.getByRole('button', { name: 'Reject order' }).focus();
  170 |   await staff.keyboard.press('Enter');
  171 |   await staff.getByLabel(/Rejection reason/).focus();
  172 |   await staff.keyboard.type('Phone was never verified');
  173 |   await staff.keyboard.press('Tab');
  174 |   await staff.keyboard.press('Enter');
  175 |   await expect(staff.getByText(NOW_POS)).toBeVisible();
  176 |   await staff.getByRole('button', { name: 'Done' }).focus();
  177 |   await staff.keyboard.press('Enter');
  178 |   await expect(staff.getByText(NOW_POS)).toHaveCount(0);
  179 | });
  180 | 
```