# Joy Karo: Shopify setup

1. **Theme**: Online Store > Themes > Add theme > Upload zip file > `joy-karo-theme.zip`.
2. **Currency**: Settings > General > PKR. Store currency pehli sale se pehle set karein.
3. **Products**: Products > Import > `joy-karo-products.csv`. Phir har product par `product-images` wali image lagayein. Prices UI se li hain, publish se pehle check kar lein.
4. **Collections**: CSV se Desk Essentials, Accessories, Lighting, Toys aur Home Décor ban jayengi. Home Décor ka handle `home-decor` check kar lein. Do khud banayein:
   - **New Arrivals** (handle `new-arrivals`): Smart collection, condition: tag is equal to `new-arrival`. Naye product par yahi tag lagayein, wo khud aa jayega.
   - **Gifts** (handle `gifts`).
5. **Pages**: Online Store > Pages. Har page ka handle aur template bilkul ye rakhein:

| Page title | Handle | Template |
|---|---|---|
| Custom | custom | custom |
| Create Custom | create-custom | create-custom |
| About | about | about |
| Contact | contact | contact |
| Help | help | help |
| Track Order | track-order | track-order |
| My Account | my-account | my-account |
| Saved | saved | saved |

6. **Contact details**: Customize > Theme settings > Contact and social.
7. **Checkout look**: Settings > Checkout > Customize. Logo lagayein, button color `#FF7A00`, fonts Poppins aur DM Sans agar list mein hon.
8. **COD**: Settings > Payments > Manual payments > Cash on Delivery.
9. **Delivery**: Settings > Shipping and delivery.

## Custom orders
- Default: request aap ki store email par aati hai. Is mein file upload nahi hota, customer link deta hai.
- File upload chahiye: "Custom Order" naam ka product banayein, har product type ek variant (Keychain, Lamp...). Phir Create Custom page > Customize > Custom order product mein select karein. Is mode mein order cart mein jata hai aur customer pehle payment karta hai.

## Order tracking stages
Order par ye tag lagayein: `in-production`, `packing`, `out-for-delivery`, `delivered`. Customer ko Track Order par wahi stage dikhega. Purana tag hatana zaroori nahi.

## Join the Joy Club
Subscribe karne wale Customers mein aate hain, tags `newsletter` aur `joy-club` ke sath.

## WhatsApp bot
Customize > Footer group > WhatsApp bot.
- **Demo mode**: on karne se sample orders JK-10456 aur JK-10421 ka jawab deta hai. Live store par off rakhein (default off hai).
- **WhatsApp number**: Theme settings > Contact and social. Number dalne ke baad "Talk to a person" seedha WhatsApp kholta hai.
- Delivery aur payment ke jawab isi section mein badal sakte hain, English aur Roman Urdu dono.
