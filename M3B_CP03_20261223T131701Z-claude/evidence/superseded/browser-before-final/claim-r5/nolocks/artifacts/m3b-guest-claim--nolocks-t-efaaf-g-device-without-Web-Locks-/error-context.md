# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m3b\guest-claim.spec.ts >> @nolocks two tabs of one phone pressing together end with one working device (without Web Locks)
- Location: tests\e2e\m3b\guest-claim.spec.ts:155:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText(/Verified table access active/).first()
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByText(/Verified table access active/).first() with timeout 5000ms
  - waiting for getByText(/Verified table access active/).first()

```

```yaml
- main:
  - paragraph: WELCOME TO
  - heading "Ramanam" [level=1]
  - paragraph: Authentic South Indian
  - paragraph: Table T5 · Main Hall
  - status: Your table is active. Explore our menu while our team assists you.
  - paragraph: Another browser is currently approved for ordering at this table. You can still browse the menu. To order from this phone instead, please ask your waiter.
  - button "Check again"
  - button "Menu"
  - button "Orders"
  - button "Service"
  - button "Bill"
  - searchbox "Search menu"
  - navigation "Mobile menu categories":
    - button "All"
    - button "Soups"
    - button "Starters"
    - button "Traditional Idli"
    - button "Rice Cakes"
    - button "Dosa"
    - button "Rava Dosa"
    - button "Ayyoo Dosa"
    - button "Vada"
    - button "Uthappa"
    - button "Sadam (Rice)"
    - button "Parotta"
    - button "Papadam"
    - button "Anna Thoda Extraa"
    - button "Dessertam"
    - button "Authentic Beverages"
    - button "Ayyoo Beverages"
  - region "Explore our menu":
    - heading "Explore our menu" [level=2]
    - heading "Soups" [level=3]
    - text: 2 items
    - heading "Rasam" [level=3]
    - paragraph: Soups · Veg, Chef Special, Jain
    - paragraph: The Spicy South Indian Soup
    - text: ₹160
    - heading "Tomato Soup" [level=3]
    - paragraph: Soups · Veg, Jain
    - paragraph: Soup Made From Ripe Red Tomatoes
    - text: ₹160
    - heading "Starters" [level=3]
    - text: 8 items
    - img "Vegetable Upma"
    - heading "Vegetable Upma" [level=3]
    - paragraph: Starters · Veg, Jain
    - paragraph: Made From Suji & Grated Fresh Vegetables
    - text: ₹130
    - heading "Fried Idli" [level=3]
    - paragraph: Starters · Veg, Jain
    - paragraph: Crispy Fried Pieces of Idli
    - text: ₹140
    - heading "French Fries" [level=3]
    - paragraph: Starters · Veg
    - paragraph: French Fries With Masala / Plain
    - paragraph: "Seasoning: Masala / Plain"
    - text: ₹140
    - heading "Masala Boondi" [level=3]
    - paragraph: Starters · Veg, Chef Special, Jain
    - paragraph: Fried Lentil Balls With Onion, Tomatoes & Special Masala
    - text: ₹160
    - img "Onion Thool Pakoras"
    - heading "Onion Thool Pakoras" [level=3]
    - paragraph: Starters · Veg
    - paragraph: Deep Fried Onion Pakoras Served Steaming Hot
    - text: ₹160
    - heading "Vegetable Appe" [level=3]
    - paragraph: Starters · Veg
    - paragraph: Crispy, soft-centered veggie bites made from fermented batter, served with chutney.
    - text: ₹160
    - img "Thayir Boondi"
    - heading "Thayir Boondi" [level=3]
    - paragraph: Starters · Veg, Jain
    - paragraph: Boondi Mixed with Sweet Curd
    - text: ₹160
    - heading "Crispy Cheese Idli" [level=3]
    - paragraph: Starters · Veg, Jain
    - paragraph: Fried Little Idlis Topped With Cheese
    - text: ₹180
    - heading "Traditional Idli" [level=3]
    - text: 5 items
    - img "Little Idli"
    - heading "Little Idli" [level=3]
    - paragraph: Traditional Idli · Veg, Jain
    - paragraph: Miniature Idlis Served With Chutney and Sambhar
    - text: ₹110
    - heading "Butter Idli" [level=3]
    - paragraph: Traditional Idli · Veg, Jain
    - paragraph: Idli Loaded With Butter
    - text: ₹135
    - heading "Rasam Idli" [level=3]
    - paragraph: Traditional Idli · Veg, Jain
    - paragraph: Idli Dipped In Spicy Rasam
    - text: ₹170
    - heading "Idli Vada" [level=3]
    - paragraph: Traditional Idli · Veg, Jain, Combination
    - paragraph: Combination of Idli & Medu Vada
    - text: ₹170
    - img "Thatte Idli"
    - heading "Thatte Idli" [level=3]
    - paragraph: Traditional Idli · Veg, Chef Special, Jain
    - paragraph: Jumbo Idli Served With Desi Ghee And Milagai Podi
    - text: ₹210
    - heading "Rice Cakes" [level=3]
    - text: 6 items
    - heading "Milagai Podi Idli" [level=3]
    - paragraph: Rice Cakes · Veg
    - paragraph: Little Idli Tossed With Milagai Podi And Butter
    - text: ₹190
    - heading "Achari Idli" [level=3]
    - paragraph: Rice Cakes · Veg
    - paragraph: The Pickle Flavoured Little Idlis
    - text: ₹190
    - heading "Chettinad Idli" [level=3]
    - paragraph: Rice Cakes · Veg
    - paragraph: Spicy Little Idli Tossed In Chettinad Gravy
    - text: ₹190
    - heading "Nilgiri Idli" [level=3]
    - paragraph: Rice Cakes · Veg, Jain
    - paragraph: Pudina (Mint) Flavoured Little Idlis
    - text: ₹190
    - heading "Vaghar Idli" [level=3]
    - paragraph: Rice Cakes · Veg, Jain
    - paragraph: Little Idli Tossed In Special Masala
    - text: ₹190
    - img "Masala Vegetable Idli"
    - heading "Masala Vegetable Idli" [level=3]
    - paragraph: Rice Cakes · Veg, Chef Special, Spicy
    - paragraph: Spiced Little Idli Tossed with Sauteed Vegetable
    - text: ₹190
    - heading "Dosa" [level=3]
    - text: 18 items
    - img "Plain Dosa"
    - heading "Plain Dosa" [level=3]
    - paragraph: Dosa · Veg, Jain
    - paragraph: Crispy Classic Plain Dosa
    - text: ₹130
    - heading "Onion Plain Dosa" [level=3]
    - paragraph: Dosa · Veg
    - paragraph: Dosa With Chopped Onion
    - text: ₹150
    - img "Mysore Dosa"
    - heading "Mysore Dosa" [level=3]
    - paragraph: Dosa · Veg
    - paragraph: A Mouthwatering Dosa With Mysore Chutney
    - text: ₹150
    - heading "Nilgiri Special Dosa" [level=3]
    - paragraph: Dosa · Veg, Jain
    - paragraph: Pudina (Mint) Flavour In Crispy Dosa
    - text: ₹150
    - heading "Cheese Plain Dosa" [level=3]
    - paragraph: Dosa · Veg, Jain
    - paragraph: Cheesy Crispy Classic Dosa
    - text: ₹170
    - img "Masala Dosa"
    - heading "Masala Dosa" [level=3]
    - paragraph: Dosa · Veg, Jain
    - paragraph: Crispy Dosa With Potato Filling
    - text: ₹170
    - heading "Onion Masala Dosa" [level=3]
    - paragraph: Dosa · Veg
    - paragraph: Special Masala Dosa With Onion Filling
    - text: ₹170
    - heading "Mysore Masala Dosa" [level=3]
    - paragraph: Dosa · Veg, Spicy
    - paragraph: Crispy Mysore Dosa With Potato Filling
    - text: ₹170
    - heading "Nilgiri Masala Dosa" [level=3]
    - paragraph: Dosa · Veg, Jain
    - paragraph: A Dosa With Refreshing Twist Of Mint
    - text: ₹170
    - heading "Cheese Masala Dosa" [level=3]
    - paragraph: Dosa · Veg, Jain
    - paragraph: A Masala Dosa Loaded With Cheese
    - text: ₹190
    - heading "Benne Dosa" [level=3]
    - paragraph: Dosa · Veg, Jain
    - paragraph: Soft, buttery dosa cooked to golden perfection with a rich aroma of pure butter.
    - text: ₹220
    - heading "Ghee Podi Plain Dosa" [level=3]
    - paragraph: Dosa · Veg, Jain
    - paragraph: Crispy Dosa Roasted In Ghee with Sprinkled Podi Masala
    - text: ₹180
    - heading "Ghee Podi Masala Dosa" [level=3]
    - paragraph: Dosa · Veg, Chef Special, Jain
    - paragraph: Crispy Masala Dosa Roasted In Ghee with Sprinkled Podi Masala
    - text: ₹210
    - heading "Chettinad Spicy Dosa" [level=3]
    - paragraph: Dosa · Veg, Spicy
    - paragraph: A Crispy Dosa Brimming With A Spicy Mix of Fresh Vegetables Filling
    - text: ₹220
    - heading "Keerai Cheese Garlic Dosa" [level=3]
    - paragraph: Dosa · Veg
    - paragraph: A Spinach And Cheese Dosa With A Hint of Garlic
    - text: ₹220
    - heading "Achari Onion Dosa" [level=3]
    - paragraph: Dosa · Veg
    - paragraph: Savor The Pickle Infused Onion Dosa
    - text: ₹220
    - img "Giant Delight Dosa"
    - heading "Giant Delight Dosa" [level=3]
    - paragraph: Dosa · Veg, Jain
    - paragraph: Big Crispy Plain Dosa
    - text: ₹300
    - heading "Majestic Karara Dosa - 4 Feet Long" [level=3]
    - paragraph: Dosa · Veg, Chef Special, Jain, Sharing
    - paragraph: Grand Culinary Experience With Our Big Majestic Masala Dosa
    - text: ₹1200
    - heading "Rava Dosa" [level=3]
    - text: 9 items
    - img "Rava Plain Dosa"
    - heading "Rava Plain Dosa" [level=3]
    - paragraph: Rava Dosa · Veg, Jain
    - paragraph: Savor The Simplicity Of Classic Crispy Rava Dosa Served With Chutney & Sambhar
    - text: ₹200
    - heading "Rava Masala Dosa" [level=3]
    - paragraph: Rava Dosa · Veg, Jain
    - paragraph: Crispy Rava Dosa with Potato Masala Filling Served With Chutney & Sambhar
    - text: ₹220
    - heading "Onion / Capsicum Rava Dosa" [level=3]
    - paragraph: Rava Dosa · Veg
    - paragraph: Rava Dosa With A Delicious Layer of Onions / Capsicum
    - paragraph: "Topping Choice: Capsicum / Onion"
    - text: ₹220
    - heading "Onion / Capsicum Rava Masala Dosa" [level=3]
    - paragraph: Rava Dosa · Veg
    - paragraph: Rava Dosa With Finely Chopped Onions / Capsicum Blended Into The Layer.
    - paragraph: "Topping Choice: Capsicum / Onion"
    - text: ₹240
    - heading "Udipi Rava Dosa" [level=3]
    - paragraph: Rava Dosa · Veg, Jain
    - paragraph: A Rava Dosa With Fresh Grated Carrot And Beet In The Layer
    - text: ₹220
    - heading "Udipi Rava Masala Dosa" [level=3]
    - paragraph: Rava Dosa · Veg, Jain
    - paragraph: A Delicious Udipi Rava Dosa with Potato Filling
    - text: ₹240
    - heading "Kanchipuram Achari Rava" [level=3]
    - paragraph: Rava Dosa · Veg, Chef Special
    - paragraph: The Deliciously Tangy And Spiced Pickle Rava Dosa
    - text: ₹290
    - heading "Ghee Podi Rava Plain Dosa" [level=3]
    - paragraph: Rava Dosa · Veg, Jain
    - paragraph: Savor The Aroma Of Ghee-Roasted Rava Dosa Sprinkled With Flavorful Podi, Served With Chutney & Sambhar
    - text: ₹250
    - heading "Ghee Podi Rava Masala Dosa" [level=3]
    - paragraph: Rava Dosa · Veg, Jain
    - paragraph: Crispy Rava Dosa infused with aromatic Ghee & Spicy Podi, stuffed with Potato Masala Filling. Served with Chutney & Sambhar.
    - text: ₹270
    - heading "Ayyoo Dosa" [level=3]
    - text: 12 items
    - heading "Peri Peri Dosa" [level=3]
    - paragraph: Ayyoo Dosa · Veg, Spicy
    - paragraph: A Crispy Dosa Infused With The Flavours of Spicy Peri Peri.
    - text: ₹170
    - heading "Cheese Peri Peri Dosa" [level=3]
    - paragraph: Ayyoo Dosa · Veg
    - paragraph: Spicy Peri Peri Dosa Topped With Melted Cheese
    - text: ₹210
    - heading "Surti Mysore Dosa" [level=3]
    - paragraph: Ayyoo Dosa · Veg
    - paragraph: Savor The Rich And Spicy Surti Mysore Dosa
    - text: ₹230
    - heading "Cheese Corn Dosa" [level=3]
    - paragraph: Ayyoo Dosa · Veg, Jain
    - paragraph: Classic Cheese Corn Dosa
    - text: ₹230
    - heading "Spring Dosa" [level=3]
    - paragraph: Ayyoo Dosa · Veg
    - paragraph: Delicious Dosa Featuring A Flavorful Vegetable Stuffing
    - text: ₹280
    - heading "Schezwan Dosa" [level=3]
    - paragraph: Ayyoo Dosa · Veg, Spicy
    - paragraph: Experience The Fusion of South Indian Dosa With A Chinese Twist
    - text: ₹280
    - heading "Paneer Dosa" [level=3]
    - paragraph: Ayyoo Dosa · Veg, Jain
    - paragraph: Crispy Dosa Stuffed With Bhurji Paneer
    - text: ₹290
    - heading "Pizza Dosa" [level=3]
    - paragraph: Ayyoo Dosa · Veg
    - paragraph: Crispy Dosa with Pizza Style Stuffing
    - text: ₹290
    - img "Jinny Roll Dosa"
    - heading "Jinny Roll Dosa" [level=3]
    - paragraph: Ayyoo Dosa · Veg, Chef Special
    - paragraph: Savor The Unique Taste of Jinny Roll Dosa.
    - text: ₹320
    - heading "Palak Paneer" [level=3]
    - paragraph: Ayyoo Dosa · Veg, Chef Special
    - paragraph: Delicious Dosa Filled With Creamy Palak Paneer
    - text: ₹340
    - heading "Dosa Platter" [level=3]
    - paragraph: Ayyoo Dosa · Veg, Jain, Combination
    - paragraph: Platter Containing Mini Version of Paneer / Spring / Ghee Podi Masala Dosa
    - text: ₹320
    - heading "Matka Dosa" [level=3]
    - paragraph: Ayyoo Dosa · Veg, Chef Special
    - paragraph: Traditional Matka Dosa, Served In Its Unique Style
    - text: ₹360
    - heading "Vada" [level=3]
    - text: 3 items
    - img "Medu Vada"
    - heading "Medu Vada" [level=3]
    - paragraph: Vada · Veg, Jain
    - paragraph: Deep Fried Lentil Doughnuts
    - text: ₹160
    - heading "Rasam Vada" [level=3]
    - paragraph: Vada · Veg, Jain
    - paragraph: Vada Dipped In Rasam
    - text: ₹180
    - heading "Thayir Vada" [level=3]
    - paragraph: Vada · Veg, Jain
    - paragraph: Vada Dipped in Sweet Curd Dressed with Dry Fruits
    - text: ₹180
    - heading "Uthappa" [level=3]
    - text: 7 items
    - heading "Double Roast Plain" [level=3]
    - paragraph: Uthappa · Veg, Jain
    - paragraph: Double Roasted Plain For An Extra Crispy Uthappa.
    - text: ₹190
    - heading "Double Roast Topping" [level=3]
    - paragraph: Uthappa · Veg
    - paragraph: Onion / Tomato / Carrot / Beet / Capsicum / Green Chilli / Mix
    - paragraph: "Topping Choice: Beet / Capsicum / Carrot / Green Chilli / Mix / Onion / Tomato"
    - text: ₹270
    - heading "Podi Double Roast Plain" [level=3]
    - paragraph: Uthappa · Veg, Jain
    - paragraph: A Spicy And Crispy Double-Roasted Plain Dosa, Infused With Podi
    - text: ₹220
    - heading "Cheese Chilly Uthappa" [level=3]
    - paragraph: Uthappa · Veg, Spicy, Jain
    - paragraph: Enjoy An Uthappa Overflowing With Melted Cheese
    - text: ₹260
    - heading "Tomato Corn Jain Uthappa" [level=3]
    - paragraph: Uthappa · Veg, Jain
    - paragraph: Delicious Tomato Corn Uthappa, Prepared In Jain Style
    - text: ₹260
    - heading "Panchavarna Uthappa" [level=3]
    - paragraph: Uthappa · Veg, Combination
    - paragraph: Savor A Delightful Mix Of Five Different Uthappa
    - text: ₹320
    - heading "Paneer Uthappa" [level=3]
    - paragraph: Uthappa · Veg, Chef Special, Jain
    - paragraph: Delicious Uthappa Topped With Paneer.
    - text: ₹320
    - heading "Sadam (Rice)" [level=3]
    - text: 6 items
    - heading "Steamed Rice with Rasam or Sambhar" [level=3]
    - paragraph: Sadam (Rice) · Veg
    - paragraph: Enjoy Comforting Plain Rice With Flavorful Rasam or Sambhar
    - paragraph: "Accompaniment Choice: Rasam / Sambhar"
    - text: ₹180
    - img "Thayir Sadam"
    - heading "Thayir Sadam" [level=3]
    - paragraph: Sadam (Rice) · Veg, Jain
    - paragraph: Savor The Rich, Distinct Flavors of Curd Rice.
    - text: ₹220
    - heading "Lemon Rice" [level=3]
    - paragraph: Sadam (Rice) · Veg, Jain
    - paragraph: Fresh And Tangy Lemon Rice For A Refreshing Twist
    - text: ₹240
    - heading "Bisi Bela Bhatt" [level=3]
    - paragraph: Sadam (Rice) · Veg, Chef Special, Spicy
    - paragraph: Fragrant Coconut Rice And Lentils Complemented With Crispy Appalam
    - text: ₹280
    - img "Vegetable Pulao"
    - heading "Vegetable Pulao" [level=3]
    - paragraph: Sadam (Rice) · Veg, Jain
    - paragraph: Delicious Vegetable Pulao Brimming With Garden Fresh Vegetables
    - text: ₹250
    - heading "Cheese Pulao" [level=3]
    - paragraph: Sadam (Rice) · Veg, Jain
    - paragraph: Delicious Pulao With A Layer of Cheese
    - text: ₹290
    - heading "Parotta" [level=3]
    - text: 2 items
    - heading "Malabari Parotta with Kurma" [level=3]
    - paragraph: Parotta · Veg, Jain
    - paragraph: Mix Veg. Gravy Sabji Served With Parotta
    - text: ₹280
    - heading "Extra Parotta" [level=3]
    - paragraph: Parotta · Veg
    - paragraph: Additional Malabari Parotta
    - text: ₹60
    - heading "Papadam" [level=3]
    - text: 3 items
    - heading "Appalam" [level=3]
    - paragraph: Papadam · Veg, Jain
    - paragraph: Tradition South Indian Papad
    - text: ₹40
    - heading "Fry / Roasted Papad" [level=3]
    - paragraph: Papadam · Veg, Jain
    - paragraph: Lentil Crisp To A Accompany Your Meal
    - paragraph: "Preparation: Fry / Roasted"
    - text: ₹30
    - heading "Masala Papad" [level=3]
    - paragraph: Papadam · Veg, Jain
    - paragraph: Savor The Blend of Fresh Vegetables And Spices In Every Bite
    - text: ₹60
    - heading "Anna Thoda Extraa" [level=3]
    - text: 4 items
    - heading "Butter" [level=3]
    - paragraph: Anna Thoda Extraa · Veg
    - paragraph: Add-on extra butter
    - text: ₹25
    - heading "Cheese" [level=3]
    - paragraph: Anna Thoda Extraa · Veg
    - paragraph: Add-on extra cheese
    - text: ₹40
    - heading "Ghee" [level=3]
    - paragraph: Anna Thoda Extraa · Veg
    - paragraph: Add-on extra ghee
    - text: ₹50
    - heading "Raita" [level=3]
    - paragraph: Anna Thoda Extraa · Veg
    - paragraph: Add-on extra raita
    - text: ₹60
    - heading "Dessertam" [level=3]
    - text: 4 items
    - heading "Payasam" [level=3]
    - paragraph: Dessertam · Veg
    - paragraph: Made With Rice, Coconut, And A Hint of Cardamom
    - text: ₹180
    - img "Kesari Halwa"
    - heading "Kesari Halwa" [level=3]
    - paragraph: Dessertam · Veg
    - paragraph: Crafted With Semolina, Ghee, Cashews, And A Saffron Infusion
    - text: ₹230
    - img "Sizzling Brownie"
    - heading "Sizzling Brownie" [level=3]
    - paragraph: Dessertam · Veg
    - paragraph: Blended With Melted Chocolate, Fresh Butter, And Pure Vanilla
    - text: ₹230
    - heading "Cassatta Icecream" [level=3]
    - paragraph: Dessertam · Veg
    - paragraph: A Delightful Mix of Cream, Chocolate, And Fresh Fruit
    - text: ₹90
    - heading "Authentic Beverages" [level=3]
    - text: 8 items
    - heading "Neer Mor / Butter Milk" [level=3]
    - paragraph: Authentic Beverages · Veg
    - paragraph: Made With Fresh Buttermilk And A Touch of Salt
    - text: ₹60
    - heading "Ginger Tea" [level=3]
    - paragraph: Authentic Beverages · Veg
    - paragraph: Ginger And Tea Leaves Perfectly Blended For Wellness
    - text: ₹80
    - img "South Indian Filter Coffee"
    - heading "South Indian Filter Coffee" [level=3]
    - paragraph: Authentic Beverages · Veg
    - paragraph: Combining Quality Coffee Beans And A Classic Filter Process
    - text: ₹80
    - heading "Bournvita Hot / Cold" [level=3]
    - paragraph: Authentic Beverages · Veg
    - paragraph: Cream Milk Blended with Bournvita
    - paragraph: "Serving Temperature: Cold / Hot"
    - text: ₹120
    - img "Sweet Lassi"
    - heading "Sweet Lassi" [level=3]
    - paragraph: Authentic Beverages · Veg
    - paragraph: A Creamy, Frothy, Refreshing Drink Made With Curd And Sugar
    - text: ₹120
    - heading "Mango Lassi" [level=3]
    - paragraph: Authentic Beverages · Veg
    - paragraph: A Creamy, Frothy, Refreshing Drink Made With Mango, Curd And Sugar
    - text: ₹150
    - img "Coconut Twister"
    - heading "Coconut Twister" [level=3]
    - paragraph: Authentic Beverages · Veg
    - paragraph: Real Coconut Extract With A Twist of Unique Flavors
    - text: ₹150
    - heading "Cold Coffee" [level=3]
    - paragraph: Authentic Beverages · Veg
    - paragraph: Made With Premium Coffee Beans And Fresh Cold Milk
    - text: ₹150
    - heading "Ayyoo Beverages" [level=3]
    - text: 9 items
    - heading "Fresh Lime Soda (Ginger/Sweet/Salty)" [level=3]
    - paragraph: Ayyoo Beverages · Veg
    - paragraph: Lemone Soda Served With Ginger/Sweet and Salty
    - paragraph: "Flavor Style: Ginger / Salty / Sweet"
    - text: ₹80
    - heading "Fresh Fruit Juice (Mosambi/Pineapple/Orange)" [level=3]
    - paragraph: Ayyoo Beverages · Veg
    - paragraph: "Pure, Natural & Delicious: Taste The Freshness In Every Sip"
    - paragraph: "Juice Flavor: Mosambi / Orange / Pineapple"
    - text: ₹140
    - heading "Mint Mojito" [level=3]
    - paragraph: Ayyoo Beverages · Veg
    - paragraph: Minty Fresh And Oh-So-Cool
    - text: ₹150
    - heading "Pinacollada" [level=3]
    - paragraph: Ayyoo Beverages · Veg
    - paragraph: A Tropical Twist For Your Refreshing Moment
    - text: ₹150
    - heading "Fruit Punch" [level=3]
    - paragraph: Ayyoo Beverages · Veg
    - paragraph: Squeeze the Day with Our Deliciously Fresh Fruit Punch
    - text: ₹150
    - heading "Lemon Lichi" [level=3]
    - paragraph: Ayyoo Beverages · Veg
    - paragraph: Lichi Drink With Zest Of Lemone
    - text: ₹150
    - heading "Blue Sea Surfer" [level=3]
    - paragraph: Ayyoo Beverages · Veg
    - paragraph: Cool And Fresh With Blue Sea Surfer
    - text: ₹150
    - heading "Aerated Soft Drinks" [level=3]
    - text: Ask staff for price
    - paragraph: Ayyoo Beverages · Veg
    - paragraph: Listed at M.R.P. in source menu — owner price configuration required before ordering.
    - text: MRP
    - heading "Bottled Water" [level=3]
    - text: Ask staff for price
    - paragraph: Ayyoo Beverages · Veg
    - paragraph: Listed at M.R.P. in source menu — owner price configuration required before ordering.
    - text: MRP
  - text: Menu prices exclude 5% demo tax.
```

# Test source

```ts
  1   | /**
  2   |  * M3-S03, M3-S04, M3-T01, M3-E-ACC-10: Start Ordering in real browsers.
  3   |  * Every test needs its own fresh, disposable, seeded database.
  4   |  */
  5   | import { execFileSync } from 'node:child_process';
  6   | import path from 'node:path';
  7   | import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
  8   | 
  9   | const need = (name: string) => {
  10  |   const value = process.env[name];
  11  |   if (!value) throw new Error(`${name} is required for the M3B claim suite`);
  12  |   return value;
  13  | };
  14  | const BASE = need('BASE_URL');
  15  | const CONTAINER = need('M3B_DB_CONTAINER');
  16  | const DB = need('VERIFY_DB_NAME');
  17  | const PASS = need('DEMO_STAFF_PASSWORD');
  18  | const REPORT = need('M3B_REPORT_DIR');
  19  | if (!/^dineflow-m3b-[a-z0-9-]+$/.test(CONTAINER) || !/^dineflow_verify_m3b_[a-z0-9_]+$/.test(DB)) {
  20  |   throw new Error('The M3B claim suite only runs against its own disposable database');
  21  | }
  22  | 
  23  | const psql = (statement: string) =>
  24  |   execFileSync('docker', ['exec', CONTAINER, 'psql', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-U', 'dineflow', '-d', DB, '-c', statement], { encoding: 'utf8' }).trim();
  25  | const sql = (query: string) => psql(`BEGIN TRANSACTION READ ONLY; ${query}; COMMIT;`);
  26  | const credentials = (visit: string) => sql(`SELECT coalesce(string_agg(status::text, ',' ORDER BY created_at), '') FROM guest_credentials WHERE session_id = '${visit}'`);
  27  | const claimsRecorded = (visit: string) => Number(sql(`SELECT count(*) FROM audit_logs WHERE action = 'guest.device.claimed' AND details->>'sessionId' = '${visit}'`));
  28  | const orders = (visit: string) => Number(sql(`SELECT count(*) FROM orders WHERE session_id = '${visit}'`));
  29  | const one = (column: string, from: string, id: string) => sql(`SELECT ${column} FROM ${from} WHERE id = '${id}'`);
  30  | 
  31  | type Actor = { cookie: string; csrf: string };
  32  | let waiter: Actor;
  33  | let table: { id: string; qr: string };
  34  | let visit: string;
  35  | const problems: string[] = [];
  36  | 
  37  | async function call(method: string, url: string, body?: unknown) {
  38  |   const res = await fetch(`${BASE}/api/v1${url}`, {
  39  |     method,
  40  |     headers: { 'content-type': 'application/json', origin: BASE, cookie: waiter.cookie, 'x-csrf-token': waiter.csrf, 'idempotency-key': crypto.randomUUID() },
  41  |     ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  42  |   });
  43  |   expect(res.ok, `${method} ${url} ${res.status}`).toBe(true);
  44  |   return (await res.json()) as { id: string };
  45  | }
  46  | const openVisit = async () =>
  47  |   (await call('POST', '/staff/sessions', { tableId: table.id, guestCount: 2, primaryWaiterId: sql(`SELECT id FROM users WHERE login = 'waiter@ramanam.demo'`) })).id;
  48  | const closeVisit = () => call('POST', `/staff/sessions/${visit}/close`, { departureConfirmed: true, expectedVersion: Number(one('version', 'dining_sessions', visit)) });
  49  | 
  50  | test.beforeEach(async () => {
  51  |   problems.length = 0;
  52  |   const res = await fetch(`${BASE}/api/v1/auth/login`, {
  53  |     method: 'POST', headers: { 'content-type': 'application/json', origin: BASE }, body: JSON.stringify({ login: 'waiter@ramanam.demo', password: PASS }),
  54  |   });
  55  |   const cookies = res.headers.getSetCookie().map((c) => c.split(';')[0]!);
  56  |   waiter = { cookie: cookies.join('; '), csrf: decodeURIComponent(cookies.find((c) => c.startsWith('df_csrf='))!.slice(8)) };
  57  |   const [id, qr] = sql(`SELECT id || '|' || qr_identifier FROM restaurant_tables WHERE table_number = 'T5'`).split('|');
  58  |   table = { id: id!, qr: qr! };
  59  |   visit = await openVisit();
  60  | });
  61  | test.afterEach(() => expect(problems, 'page errors and server errors').toEqual([]));
  62  | 
  63  | async function phone(browser: Browser, setUp?: (c: BrowserContext) => Promise<void>) {
  64  |   const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  65  |   await setUp?.(context);
  66  |   context.on('weberror', (e) => problems.push(e.error().message));
  67  |   context.on('response', (r) => r.status() >= 500 && problems.push(`${r.status()} ${r.url()}`));
  68  |   return { context, page: await scan(context) };
  69  | }
  70  | async function scan(context: BrowserContext) {
  71  |   const page = await context.newPage();
  72  |   await page.goto(`${BASE}/guest/table/${table.qr}`);
  73  |   await expect(page.getByRole('heading', { name: 'Ramanam' })).toBeVisible();
  74  |   return page;
  75  | }
  76  | const startButton = (page: Page) => page.getByRole('button', { name: 'Start Ordering' }).first();
> 77  | const signedIn = (page: Page) => expect(page.getByText(/Verified table access active/).first()).toBeVisible();
      |                                                                                                 ^ Error: expect(locator).toBeVisible() failed
  78  | const heldElsewhere = (page: Page) => expect(page.getByText(/Another browser is currently approved/)).toBeVisible();
  79  | const status = (page: Page, url: string) => page.evaluate(async (u) => (await fetch(`/api/v1${u}`, { credentials: 'include' })).status, url);
  80  | const PRIVATE = ['/guest/session', '/guest/orders', '/guest/bill', '/guest/receipt', '/guest/service-requests'];
  81  | async function addDish(page: Page) {
  82  |   await page.getByRole('button', { name: /^Menu$/ }).click();
  83  |   await page.getByPlaceholder(/Search/).first().fill('Rasam');
  84  |   await page.getByRole('button', { name: 'Customize and add Rasam', exact: true }).click();
  85  |   await page.getByRole('button', { name: /Add to order/ }).click();
  86  |   await page.getByRole('button', { name: /View cart/ }).click();
  87  | }
  88  | /** Holds every request to `url` until `count` have arrived, then lets them go together. */
  89  | function together(count: number) {
  90  |   let release!: () => void;
  91  |   const all = new Promise<void>((r) => (release = r));
  92  |   let arrived = 0;
  93  |   return async () => {
  94  |     if (++arrived >= count) release();
  95  |     await all;
  96  |   };
  97  | }
  98  | 
  99  | test('@claim scanning claims nothing; pressing Start Ordering does, and staff still confirm the order', async ({ browser }) => {
  100 |   const { context, page } = await phone(browser);
  101 |   await expect(startButton(page)).toBeVisible();
  102 |   await page.reload();
  103 |   await expect(startButton(page)).toBeVisible();
  104 |   expect(credentials(visit)).toBe('');
  105 |   expect((await context.cookies()).map((c) => c.name)).toEqual([]);
  106 | 
  107 |   await addDish(page);
  108 |   await expect(page.getByRole('button', { name: /Submit order/ })).toHaveCount(0);
  109 |   await page.getByRole('dialog').getByRole('button', { name: 'Start Ordering' }).click();
  110 |   await page.getByRole('button', { name: /Submit order · ₹/ }).click();
  111 |   await expect(page.getByText('PENDING').first()).toBeVisible();
  112 |   await expect(page.getByText(/Awaiting waiter verification/)).toHaveCount(0);
  113 |   await signedIn(page);
  114 |   expect([credentials(visit), claimsRecorded(visit), orders(visit)]).toEqual(['APPROVED', 1, 1]);
  115 |   expect(sql(`SELECT count(*) FROM kitchen_tasks`)).toBe('0');
  116 |   const cookies = await context.cookies();
  117 |   expect(cookies.find((c) => c.name === 'df_guest_session')).toMatchObject({ httpOnly: true, sameSite: 'Lax' });
  118 |   const secret = cookies.find((c) => c.name === 'df_guest_session')!.value;
  119 |   expect(await page.evaluate(() => JSON.stringify({ ...localStorage }) + location.href)).not.toContain(secret);
  120 | 
  121 |   const order = sql(`SELECT id || '|' || version FROM orders WHERE session_id = '${visit}'`).split('|');
  122 |   await call('POST', `/staff/orders/${order[0]}/accept`, { expectedVersion: Number(order[1]) });
  123 |   await expect(page.getByText('ACCEPTED').first()).toBeVisible();
  124 |   expect(sql(`SELECT count(*) FROM kitchen_tasks`)).toBe('1');
  125 | 
  126 |   // The same browser, reloaded and in a second tab, is still the ordering device; another one is not.
  127 |   await page.reload();
  128 |   await signedIn(page);
  129 |   await signedIn(await scan(context));
  130 |   const other = await phone(browser);
  131 |   await heldElsewhere(other.page);
  132 |   await expect(startButton(other.page)).toHaveCount(0);
  133 |   await expect(other.page.getByText('Rasam').first()).toBeVisible();
  134 |   for (const url of PRIVATE) expect(await status(other.page, url), url).toBe(401);
  135 |   expect([credentials(visit), claimsRecorded(visit)]).toEqual(['APPROVED', 1]);
  136 | });
  137 | 
  138 | test('@race two phones pressing at the same moment: one orders, the other is told and can still browse', async ({ browser }) => {
  139 |   const [a, b] = [await phone(browser), await phone(browser)];
  140 |   const hold = together(2);
  141 |   for (const p of [a, b]) await p.page.route('**/guest/sessions/claim', async (r) => { await hold(); await r.continue(); });
  142 |   const answers = [a, b].map((p) => p.page.waitForResponse('**/guest/sessions/claim'));
  143 |   await Promise.all([a, b].map((p) => startButton(p.page).click()));
  144 |   const statuses = (await Promise.all(answers)).map((r) => r.status());
  145 |   expect([...statuses].sort()).toEqual([200, 409]);
  146 |   const [won, lost] = statuses[0] === 200 ? [a, b] : [b, a];
  147 |   await signedIn(won!.page);
  148 |   await expect(lost!.page.getByText(/Another device is already ordering/)).toBeVisible();
  149 |   await heldElsewhere(lost!.page);
  150 |   await expect(lost!.page.getByText('Rasam').first()).toBeVisible();
  151 |   expect([credentials(visit), claimsRecorded(visit)]).toEqual(['APPROVED', 1]);
  152 | });
  153 | 
  154 | for (const locks of [true, false]) {
  155 |   test(`@${locks ? 'tabs' : 'nolocks'} two tabs of one phone pressing together end with one working device (${locks ? 'with' : 'without'} Web Locks)`, async ({ browser }) => {
  156 |     const { context, page } = await phone(browser, async (c) => {
  157 |       if (!locks) await c.addInitScript(() => Object.defineProperty(Navigator.prototype, 'locks', { value: undefined }));
  158 |     });
  159 |     expect(await page.evaluate(() => Boolean(navigator.locks))).toBe(locks);
  160 |     const second = await scan(context);
  161 |     let claims = 0;
  162 |     context.on('request', (r) => r.url().endsWith('/guest/sessions/claim') && claims++);
  163 |     await Promise.all([startButton(page).click(), startButton(second).click()]);
  164 |     await signedIn(page);
  165 |     await signedIn(second);
  166 |     expect([credentials(visit), claimsRecorded(visit)]).toEqual(['APPROVED', 1]);
  167 |     if (locks) expect(claims).toBe(1);
  168 |     // Both tabs can order with what they now hold, once the guest looks at them.
  169 |     for (const [i, tab] of [page, second].entries()) {
  170 |       await tab.bringToFront();
  171 |       await tab.reload();
  172 |       await signedIn(tab);
  173 |       await addDish(tab);
  174 |       await tab.getByRole('button', { name: /Submit order · ₹/ }).click();
  175 |       await expect.poll(() => orders(visit)).toBe(i + 1);
  176 |     }
  177 |   });
```