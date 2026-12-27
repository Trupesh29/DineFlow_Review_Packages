# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m3f\menu-live.spec.ts >> @waiting MF-22: a phone at a table without a visit offers ordering soon after staff open it, without a reload
- Location: tests\e2e\m3f\menu-live.spec.ts:216:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByRole('button', { name: 'Start Ordering' }).first()
Expected: visible
Timeout: 45000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByRole('button', { name: 'Start Ordering' }).first() with timeout 45000ms
  - waiting for getByRole('button', { name: 'Start Ordering' }).first()

```

```yaml
- main:
  - paragraph: WELCOME TO
  - heading "Ramanam" [level=1]
  - paragraph: Authentic South Indian
  - paragraph: Table T2 · Main Hall
  - status: This table is not open for ordering yet. You can browse our menu while staff prepares your table.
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
  128 |       await staff.getByRole('button', { name: 'Use the new prices' }).click();
  129 |       await expect(confirm(staff)).toBeEnabled();
  130 |       await guest.getByRole('button', { name: /accept|updated price|use/i }).first().click();
  131 |       await expect(submitOrder(guest)).toBeEnabled();
  132 |     }
  133 |   }
  134 |   await picture(staff, 'stale-staff');
  135 |   await picture(guest, 'stale-guest');
  136 |   await expect(staff.getByText(/Sold out: Rasam/)).toBeVisible();
  137 |   expect(written(visit)).toMatchObject({ orders: 0, billTotalMinor: '0' });
  138 |   expectNoProblems();
  139 | });
  140 | 
  141 | test('@order MF-20: events that come late, twice or the wrong way round leave the newest price on both screens, ten times', async ({ browser }) => {
  142 |   test.setTimeout(150_000);
  143 |   const owner = await signIn('owner');
  144 |   const visit = await openVisit(await signIn('waiter'), 'T2');
  145 |   const staff = await newPage(browser);
  146 |   const guest = await newPage(browser, 390, 844);
  147 |   const lines = [await wire(staff), await wire(guest)];
  148 |   await login(staff);
  149 |   await openPos(staff, visit);
  150 |   await staff.getByLabel('Search POS menu').fill('Rasam');
  151 |   await guest.goto(tableAddress('T2'));
  152 |   await startOrdering(guest);
  153 |   await guest.getByPlaceholder(/Search/).first().fill('Rasam');
  154 |   for (let round = 1; round <= 10; round++) {
  155 |     for (const l of lines) Object.assign(l.state, { keep: true, kept: [] });
  156 |     await setPrice(owner, 200 + 2 * round);
  157 |     await setPrice(owner, 201 + 2 * round);
  158 |     for (const l of lines) await expect.poll(() => l.state.kept.length).toBeGreaterThanOrEqual(2);
  159 |     for (const l of lines) {
  160 |       l.state.keep = false;
  161 |       const [older, newer] = l.state.kept.slice(-2) as [string, string];
  162 |       l.deliver([newer, older, older, newer, older]);
  163 |     }
  164 |     for (const p of [staff, guest]) await expect(guestPrice(p, 201 + 2 * round), `round ${round}`).toBeVisible();
  165 |   }
  166 |   expectNoProblems();
  167 | });
  168 | 
  169 | test('@reconnect MF-21 M3-S14 M3-T10: what happened while the line was cut is on every screen once it is back, ten times', async ({ browser }) => {
  170 |   test.setTimeout(240_000);
  171 |   const owner = await signIn('owner');
  172 |   const waiterApi = await signIn('waiter');
  173 |   const visit = await openVisit(waiterApi, 'T2');
  174 |   const names = ['waiter', 'kitchen', 'cashier', 'manager', 'owner'] as const;
  175 |   const screens = {} as Record<(typeof names)[number] | 'guest' | 'floor', { page: Page; line: Awaited<ReturnType<typeof wire>> }>;
  176 |   for (const name of [...names, 'floor'] as const) {
  177 |     const page = await newPage(browser);
  178 |     screens[name] = { page, line: await wire(page) };
  179 |     await login(page, name === 'floor' ? 'waiter' : name);
  180 |   }
  181 |   const guest = await newPage(browser, 390, 844);
  182 |   screens.guest = { page: guest, line: await wire(guest) };
  183 |   await guest.goto(tableAddress('T2'));
  184 |   await startOrdering(guest);
  185 |   await guest.getByRole('button', { name: /^Orders/ }).first().click();
  186 |   await openPos(screens.waiter.page, visit);
  187 |   await screens.waiter.page.getByLabel('Search POS menu').fill('Rasam');
  188 |   const station = sql(`SELECT s.name FROM menu_items i JOIN kitchen_stations s ON s.id = i.station_id WHERE i.external_key = 'ram-item-rasam'`);
  189 |   await screens.kitchen.page.getByRole('tab', { name: station }).click();
  190 |   await screens.owner.page.getByRole('button', { name: /^Billing/ }).first().click();
  191 |   const tables = ['T3', 'T4', 'T5', 'T6', 'T7'];
  192 |   for (let round = 1; round <= 10; round++) {
  193 |     const all = Object.values(screens);
  194 |     for (const s of all) await s.line.cut();
  195 |     await setPrice(owner, 300 + round);
  196 |     expect((await pos(visit)).status).toBe(201);
  197 |     if (round <= tables.length) await openVisit(waiterApi, tables[round - 1]!);
  198 |     const number = sql(`SELECT display_number FROM orders ORDER BY created_at DESC LIMIT 1`);
  199 |     const total = Number(sql(`SELECT total_minor FROM bills WHERE session_id = '${visit}'`)) / 100;
  200 |     const rupees = total.toFixed(2);
  201 |     // Nobody can know yet; the screens still show the state of before.
  202 |     await expect(guest.getByText(new RegExp(`${number}\\b`))).toHaveCount(0);
  203 |     for (const s of all) await s.line.mend();
  204 |     const soon = { timeout: 12_000 }; // sooner than any screen asks by itself
  205 |     await expect(guestPrice(screens.waiter.page, 300 + round), `waiter ${round}`).toBeVisible(soon);
  206 |     await expect(guest.getByText(new RegExp(`${number}\\b`)).first(), `guest ${round}`).toBeVisible(soon);
  207 |     await expect(screens.kitchen.page.getByText(number, { exact: true }).first(), `kitchen ${round}`).toBeVisible(soon);
  208 |     for (const name of ['cashier', 'manager', 'owner'] as const) await expect(screens[name].page.getByText(new RegExp(`₹${rupees.replace('.', '\\.').replace(/\\\.00$/, '(\\.00)?')}`)).first(), `${name} ${round}`).toBeVisible(soon);
  209 |     if (round <= tables.length) await expect(screens.floor.page.getByRole('button', { name: new RegExp(`^${tables[round - 1]}\\b.*(OCCUPIED|Occupied|guests)`, 's') }).first(), `floor ${round}`).toBeVisible(soon);
  210 |   }
  211 |   record('reconnect', Object.fromEntries(Object.entries(screens).map(([k, s]) => [k, s.line.state.connects])));
  212 |   for (const s of Object.values(screens)) expect(s.line.state.connects).toBeGreaterThanOrEqual(11);
  213 |   expectNoProblems();
  214 | });
  215 | 
  216 | test('@waiting MF-22: a phone at a table without a visit offers ordering soon after staff open it, without a reload', async ({ browser }) => {
  217 |   test.setTimeout(120_000);
  218 |   const waiter = await signIn('waiter');
  219 |   const page = await newPage(browser, 390, 844);
  220 |   let loads = 0;
  221 |   const asked: number[] = [];
  222 |   page.on('request', (r) => { if (/\/api\/v1\/(public|guest)\/.*table|\/guest\/tables?\//.test(r.url())) asked.push(Date.now()); });
  223 |   await page.goto(tableAddress('T2'));
  224 |   page.on('load', () => (loads += 1));
  225 |   await expect(page.getByText(/Ramanam/).first()).toBeVisible();
  226 |   await expect(page.getByRole('button', { name: 'Start Ordering' })).toHaveCount(0);
  227 |   const visit = await openVisit(waiter, 'T2');
> 228 |   await expect(page.getByRole('button', { name: 'Start Ordering' }).first()).toBeVisible({ timeout: 45_000 });
      |                                                                              ^ Error: expect(locator).toBeVisible() failed
  229 |   expect(loads).toBe(0);
  230 |   expect(sql(`SELECT count(*) FROM guest_credentials`), 'seeing it is not claiming it').toBe('0');
  231 |   await startOrdering(page);
  232 |   expect(sql(`SELECT session_id FROM guest_credentials WHERE status = 'APPROVED'`)).toBe(visit);
  233 |   record('waiting', { questions: asked.length });
  234 |   // Once there is a visit, the question stops.
  235 |   const n = asked.length;
  236 |   await page.waitForTimeout(25_000);
  237 |   expect(asked.length - n).toBeLessThanOrEqual(1);
  238 |   expectNoProblems();
  239 | });
  240 | 
  241 | test('@old MF-23 M3-S15 M3-S21: answers of the last visit, held back over a turnover, change nothing for the next, four times', async ({ browser }) => {
  242 |   test.setTimeout(240_000);
  243 |   const waiter = await signIn('waiter');
  244 |   const table = 'T2';
  245 |   let visit = await openVisit(waiter, table);
  246 |   const guest = await phoneAt(browser, table);
  247 |   for (let round = 1; round <= 4; round++) { // more would meet the limit on claims from one address
  248 |     const mark = sql(`SELECT count(*) FROM orders`);
  249 |     const answers = await hold(guest, /\/api\/v1\/guest\/(session|orders|bill|service-requests)(\?|$)/, 'before the page', 'GET');
  250 |     // The next round of questions is answered by the server for the old visit, and kept.
  251 |     await guest.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
  252 |     expect((await pos(visit)).status).toBe(201);
  253 |     await answers.arrived(1);
  254 |     const old = { visit, number: sql(`SELECT display_number FROM orders ORDER BY created_at DESC LIMIT 1`) };
  255 |     expect(sql(`SELECT count(*) FROM orders`)).toBe(String(Number(mark) + 1));
  256 |     // The party leaves: its dish is cancelled, so that the visit can simply be closed.
  257 |     const item = sql(`SELECT i.id || '|' || k.version FROM order_items i JOIN kitchen_tasks k ON k.order_item_id = i.id JOIN orders o ON o.id = i.order_id WHERE o.session_id = '${visit}'`).split('|');
  258 |     expect((await call(waiter, `/staff/order-items/${item[0]}/cancel`, { reason: 'Left', expectedVersion: Number(item[1]) })).status).toBeLessThan(300);
  259 |     await closeAndClean(waiter, visit, table);
  260 |     visit = await openVisit(waiter, table);
  261 |     await guest.evaluate(() => window.dispatchEvent(new Event('visibilitychange'))); // somebody looks at the phone again
  262 |     await expect(guest.getByRole('button', { name: 'Start Ordering' }).first()).toBeVisible({ timeout: 30_000 });
  263 |     await answers.release();
  264 |     await guest.waitForTimeout(150);
  265 |     await expect(guest.getByRole('button', { name: 'Start Ordering' }).first(), 'the old answers do not sign the phone in').toBeVisible();
  266 |     await startOrdering(guest);
  267 |     expect(await guest.locator('body').innerText()).not.toContain(old.number);
  268 |     await guest.getByRole('button', { name: /^Orders/ }).first().click();
  269 |     expect(await guest.locator('body').innerText()).not.toContain(old.number);
  270 |     await guest.getByRole('button', { name: 'Menu', exact: true }).first().click();
  271 |     expect(written(visit)).toMatchObject({ orders: 0, billTotalMinor: '0' });
  272 |     expect(sql(`SELECT count(*) FROM guest_credentials WHERE session_id = '${visit}' AND status = 'APPROVED'`)).toBe('1');
  273 |   }
  274 |   expectNoProblems();
  275 | });
  276 | 
```