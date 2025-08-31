export interface TimelineMoment {
  id: string;
  title: string;
  description: string;
}

export interface Scenario {
  id: string;
  name: string;
  description: string;
  momentIds: string[];
}

// Coffee shop user journey - simplified for clean navigation
export const COFFEE_SHOP_TIMELINE: TimelineMoment[] = [
  {
    id: 'app-launch',
    title: 'App Launch',
    description: 'User opens Café Brew app and sees the main interface'
  },
  {
    id: 'browse-menu',
    title: 'Browse Menu',
    description: 'User explores the coffee menu with popular items and categories'
  },
  {
    id: 'view-popular',
    title: 'View Popular Items',
    description: 'User scrolls through popular items like Latte and Frappuccino'
  },
  {
    id: 'search-items',
    title: 'Search Menu',
    description: 'User searches for "latte" in the search bar'
  },
  {
    id: 'select-latte',
    title: 'Select Latte',
    description: 'User taps on Latte item to customize it'
  },
  {
    id: 'customize-size',
    title: 'Choose Size',
    description: 'User selects Large size for their latte'
  },
  {
    id: 'add-extras',
    title: 'Add Extras',
    description: 'User adds Oat Milk and Extra Shot'
  },
  {
    id: 'add-to-cart',
    title: 'Add to Cart',
    description: 'Item being added to cart'
  },
  {
    id: 'view-cart',
    title: 'View Cart',
    description: 'User navigates to cart to see their Large Latte with extras'
  },
  {
    id: 'review-order',
    title: 'Review Order',
    description: 'User reviews their order details and sees order summary'
  },
  {
    id: 'proceed-checkout',
    title: 'Proceed to Checkout',
    description: 'User initiates checkout process'
  },
  {
    id: 'checkout-modal',
    title: 'Checkout Options',
    description: 'User sees payment and pickup time selection'
  },
  {
    id: 'select-payment',
    title: 'Select Payment',
    description: 'User chooses Apple Pay as payment method'
  },
  {
    id: 'choose-pickup',
    title: 'Choose Pickup Time',
    description: 'User selects ASAP pickup time'
  },
  {
    id: 'place-order',
    title: 'Place Order',
    description: 'Processing payment and creating order'
  },
  {
    id: 'order-success',
    title: 'Order Confirmed',
    description: 'Order successfully placed with confirmation details'
  },
  {
    id: 'view-orders',
    title: 'Order History',
    description: 'User checks their past and current orders'
  },
  {
    id: 'track-order',
    title: 'Track Order',
    description: 'User sees their current order is being prepared'
  }
];

export const SCENARIOS: Scenario[] = [
  {
    id: 'happy-path',
    name: 'Happy Path',
    description: 'Complete user journey from app launch to order tracking',
    momentIds: [
      'app-launch',
      'browse-menu',
      'view-popular',
      'select-latte',
      'customize-size',
      'add-extras',
      'add-to-cart',
      'view-cart',
      'review-order',
      'proceed-checkout',
      'checkout-modal',
      'select-payment',
      'choose-pickup',
      'place-order',
      'order-success',
      'view-orders',
      'track-order'
    ]
  },
  {
    id: 'search-focused',
    name: 'Search User',
    description: 'User who prefers to search rather than browse popular items',
    momentIds: [
      'app-launch',
      'browse-menu',
      'search-items',
      'select-latte',
      'customize-size',
      'add-extras',
      'add-to-cart',
      'view-cart',
      'proceed-checkout',
      'checkout-modal',
      'select-payment',
      'choose-pickup',
      'place-order',
      'order-success'
    ]
  },
  {
    id: 'quick-order',
    name: 'Quick Order',
    description: 'Express checkout - minimal customization, fast ordering',
    momentIds: [
      'app-launch',
      'browse-menu',
      'view-popular',
      'select-latte',
      'add-to-cart',
      'view-cart',
      'proceed-checkout',
      'checkout-modal',
      'place-order',
      'order-success'
    ]
  }
];