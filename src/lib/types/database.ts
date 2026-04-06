// Module keys for feature gating
export type ModuleKey =
  | "delivery_basic"
  | "delivery_advanced"
  | "analytics"
  | "marketing"
  | "inventory"
  | "loyalty"
  | "multi_station"
  | "staff_management"
  | "menu_details"
  | "menu_variants"
  | "menu_addons";

export interface RestaurantModule {
  id: string;
  restaurant_id: string;
  module_key: ModuleKey;
  enabled: boolean;
  enabled_at: string;
  enabled_by: string | null;
}

export const ALL_MODULES: { key: ModuleKey; label: string; description: string }[] = [
  { key: "delivery_basic", label: "Dostava (osnovna)", description: "Vozaci, GPS pracenje, preuzimanje i dostava" },
  { key: "delivery_advanced", label: "Dostava (napredna)", description: "Mapa, ETA, chat, ocene, foto dokaz" },
  { key: "analytics", label: "Analitika", description: "Grafikoni, izvestaji, trendovi prodaje" },
  { key: "marketing", label: "Marketing", description: "SMS/Viber kampanje, promocije" },
  { key: "inventory", label: "Inventar", description: "Pracenje zaliha, automatska obavestenja" },
  { key: "loyalty", label: "Loyalty program", description: "Poeni, nagrade za musterije" },
  { key: "multi_station", label: "Visestruke stanice", description: "Konfiguracija 1-4 monitora" },
  { key: "staff_management", label: "Osoblje & Audit", description: "PIN sistem, audit log, pracenje aktivnosti" },
  { key: "menu_details", label: "Detalji menija", description: "Alergeni, dijeta oznake, kalorije, vreme pripreme, zacinjenost, bedzevi" },
  { key: "menu_variants", label: "Velicine / varijante", description: "S/M/L opcije sa razlicitim cenama za stavke" },
  { key: "menu_addons", label: "Dodaci / prilozi", description: "Ekstra sir, pomfrit, sosevi — sa cenama po dodatku" },
];

// Station configuration types
export type StationView = "kitchen" | "orders" | "pickup" | "driver";
export type StationAuth = "admin" | "pin_kitchen" | "pin_reception" | "pin_driver" | "any_pin";

export interface StationDefinition {
  id: string;
  label: string;
  views: StationView[];
  auth: StationAuth;
}

export interface StationConfig {
  mode: 1 | 2 | 3 | 4;
  stations: StationDefinition[];
}

export type OrderStatus = "nova" | "priprema" | "gotova" | "recepcija" | "otkazana";
export type OrderType = "na_mestu" | "za_poneti" | "dostava";
export type LoyaltyType = "earned" | "redeemed";
export type DeliveryStatus = "ceka" | "preuzeta" | "na_putu" | "dostavljena";
export type PromoChannel = "sms" | "viber";
export type StaffRole = "kitchen" | "reception";

export type Database = {
  public: {
    Tables: {
      restaurants: {
        Row: Restaurant;
        Insert: Omit<Restaurant, "id" | "created_at"> & { id?: string; created_at?: string };
        Update: Partial<Restaurant>;
        Relationships: [];
      };
      categories: {
        Row: Category;
        Insert: Omit<Category, "id"> & { id?: string };
        Update: Partial<Category>;
        Relationships: [];
      };
      menu_items: {
        Row: MenuItem;
        Insert: Omit<MenuItem, "id"> & { id?: string };
        Update: Partial<MenuItem>;
        Relationships: [];
      };
      orders: {
        Row: Order;
        Insert: Omit<Order, "id" | "created_at"> & {
          id?: string;
          created_at?: string;
          table_number?: number | null;
          status?: OrderStatus;
          customer_phone?: string | null;
          customer_id?: string | null;
          notes?: string | null;
        };
        Update: Partial<Order>;
        Relationships: [];
      };
      order_items: {
        Row: OrderItem;
        Insert: Omit<OrderItem, "id"> & { id?: string; notes?: string | null };
        Update: Partial<OrderItem>;
        Relationships: [];
      };
      ingredients: {
        Row: Ingredient;
        Insert: Omit<Ingredient, "id"> & { id?: string };
        Update: Partial<Ingredient>;
        Relationships: [];
      };
      item_ingredients: {
        Row: ItemIngredient;
        Insert: ItemIngredient;
        Update: Partial<ItemIngredient>;
        Relationships: [];
      };
      customers: {
        Row: Customer;
        Insert: Omit<Customer, "id" | "created_at"> & { id?: string; created_at?: string };
        Update: Partial<Customer>;
        Relationships: [];
      };
      loyalty_events: {
        Row: LoyaltyEvent;
        Insert: Omit<LoyaltyEvent, "id" | "created_at"> & { id?: string; created_at?: string };
        Update: Partial<LoyaltyEvent>;
        Relationships: [];
      };
      drivers: {
        Row: Driver;
        Insert: Omit<Driver, "id"> & { id?: string };
        Update: Partial<Driver>;
        Relationships: [];
      };
      deliveries: {
        Row: Delivery;
        Insert: Omit<Delivery, "id" | "created_at"> & {
          id?: string;
          created_at?: string;
          driver_id?: string | null;
          status?: DeliveryStatus;
          lat?: number | null;
          lng?: number | null;
        };
        Update: Partial<Delivery>;
        Relationships: [];
      };
      promo_campaigns: {
        Row: PromoCampaign;
        Insert: Omit<PromoCampaign, "id" | "created_at"> & {
          id?: string;
          created_at?: string;
          sent_at?: string | null;
        };
        Update: Partial<PromoCampaign>;
        Relationships: [];
      };
      staff_pins: {
        Row: StaffPin;
        Insert: Omit<StaffPin, "id" | "created_at"> & { id?: string; created_at?: string };
        Update: Partial<StaffPin>;
        Relationships: [];
      };
      order_status_history: {
        Row: OrderStatusHistory;
        Insert: Omit<OrderStatusHistory, "id" | "created_at"> & { id?: string; created_at?: string; changed_by?: string | null };
        Update: Partial<OrderStatusHistory>;
        Relationships: [];
      };
      push_subscriptions: {
        Row: PushSubscription;
        Insert: Omit<PushSubscription, "id" | "created_at"> & {
          id?: string;
          created_at?: string;
          driver_id?: string | null;
          order_id?: string | null;
        };
        Update: Partial<PushSubscription>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

export interface Restaurant {
  id: string;
  name: string;
  slug: string;
  address: string;
  phone: string;
  logo_url: string | null;
  settings: Record<string, unknown>;
  owner_id: string;
  lat: number | null;
  lng: number | null;
  geofence_radius: number;
  created_at: string;
}

export interface Category {
  id: string;
  restaurant_id: string;
  name: string;
  sort_order: number;
}

export const ALLERGEN_LIST = [
  { key: "gluten", label: "Gluten", emoji: "🌾" },
  { key: "dairy", label: "Mlečni proizvodi", emoji: "🥛" },
  { key: "eggs", label: "Jaja", emoji: "🥚" },
  { key: "nuts", label: "Orašasti plodovi", emoji: "🥜" },
  { key: "peanuts", label: "Kikiriki", emoji: "🫘" },
  { key: "soy", label: "Soja", emoji: "🫛" },
  { key: "fish", label: "Riba", emoji: "🐟" },
  { key: "shellfish", label: "Školjke", emoji: "🦐" },
  { key: "sesame", label: "Susam", emoji: "⚪" },
  { key: "mustard", label: "Senf", emoji: "🟡" },
  { key: "celery", label: "Celer", emoji: "🥬" },
  { key: "sulfites", label: "Sulfiti", emoji: "🍷" },
] as const;

export const DIETARY_TAGS = [
  { key: "vegan", label: "Vegan", emoji: "🌱" },
  { key: "vegetarian", label: "Vegetarijansko", emoji: "🥗" },
  { key: "gluten_free", label: "Bez glutena", emoji: "🚫🌾" },
  { key: "dairy_free", label: "Bez mleka", emoji: "🚫🥛" },
  { key: "keto", label: "Keto", emoji: "🥑" },
  { key: "halal", label: "Halal", emoji: "☪️" },
  { key: "organic", label: "Organsko", emoji: "🌿" },
] as const;

export const BADGE_OPTIONS = [
  { key: "new", label: "Novo", color: "bg-green-100 text-green-700" },
  { key: "popular", label: "Popularno", color: "bg-orange-100 text-orange-700" },
  { key: "chef_special", label: "Preporuka kuvara", color: "bg-purple-100 text-purple-700" },
  { key: "seasonal", label: "Sezonsko", color: "bg-blue-100 text-blue-700" },
  { key: "limited", label: "Ograničeno", color: "bg-red-100 text-red-700" },
  { key: "spicy", label: "Ljuto", color: "bg-red-100 text-red-700" },
] as const;

export interface MenuItem {
  id: string;
  category_id: string;
  restaurant_id: string;
  name: string;
  description: string | null;
  price: number;
  image_url: string | null;
  available: boolean;
  sort_order: number;
  allergens: string[];
  dietary_tags: string[];
  calories: number | null;
  prep_time: number | null;
  spice_level: number;
  badges: string[];
}

export interface MenuItemVariant {
  id: string;
  menu_item_id: string;
  name: string;
  price: number;
  sort_order: number;
}

export interface MenuItemAddon {
  id: string;
  restaurant_id: string;
  name: string;
  price: number;
  available: boolean;
  sort_order: number;
}

export interface Order {
  id: string;
  restaurant_id: string;
  table_number: number | null;
  status: OrderStatus;
  total: number;
  type: OrderType;
  customer_phone: string | null;
  customer_id: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  menu_item_id: string;
  quantity: number;
  price: number;
  notes: string | null;
  variant_id: string | null;
  addon_ids: string[];
  variant_name: string | null;
  addon_names: string[];
  base_price: number | null;
  addons_price: number;
}

export interface Ingredient {
  id: string;
  restaurant_id: string;
  name: string;
  unit: string;
  quantity: number;
  min_threshold: number;
}

export interface ItemIngredient {
  menu_item_id: string;
  ingredient_id: string;
  quantity_used: number;
}

export interface Customer {
  id: string;
  phone: string;
  name: string | null;
  points: number;
  restaurant_id: string;
  created_at: string;
}

export interface LoyaltyEvent {
  id: string;
  customer_id: string;
  order_id: string | null;
  points: number;
  type: LoyaltyType;
  created_at: string;
}

export interface Driver {
  id: string;
  restaurant_id: string;
  name: string;
  phone: string;
  pin: string;
  active: boolean;
  avg_rating: number;
  total_deliveries: number;
  earnings_per_delivery: number;
}

export interface Delivery {
  id: string;
  order_id: string;
  driver_id: string | null;
  status: DeliveryStatus;
  address: string;
  lat: number | null;
  lng: number | null;
  estimated_minutes: number | null;
  accepted_at: string | null;
  picked_up_at: string | null;
  delivered_at: string | null;
  created_at: string;
}

export interface PromoCampaign {
  id: string;
  restaurant_id: string;
  message: string;
  channel: PromoChannel;
  target_segment: string;
  sent_at: string | null;
  created_at: string;
}

export type PushRole = "kitchen" | "driver" | "orders" | "customer";

export interface StaffPin {
  id: string;
  restaurant_id: string;
  role: StaffRole;
  name: string;
  pin_hash: string;
  active: boolean;
  created_at: string;
}

export interface OrderStatusHistory {
  id: string;
  order_id: string;
  status: string;
  changed_by: string | null;
  created_at: string;
}

export interface SystemAdmin {
  id: string;
  user_id: string;
  name: string;
  created_at: string;
}

export interface PushSubscription {
  id: string;
  endpoint: string;
  keys_p256dh: string;
  keys_auth: string;
  role: PushRole;
  restaurant_id: string;
  driver_id: string | null;
  order_id: string | null;
  active: boolean;
  created_at: string;
}

export interface DeliveryRating {
  id: string;
  delivery_id: string;
  order_id: string;
  driver_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
}

export interface DeliveryPhoto {
  id: string;
  delivery_id: string;
  photo_url: string;
  uploaded_at: string;
}

export interface DeliveryChatMessage {
  id: string;
  delivery_id: string;
  sender: "driver" | "customer";
  message: string;
  created_at: string;
}

export interface DriverEarning {
  id: string;
  driver_id: string;
  order_id: string;
  delivery_id: string;
  amount: number;
  created_at: string;
}
