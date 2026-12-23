import type { PrintCategory } from '@/lib/constants';

export type UserRole = 'customer' | 'admin';

export type ProductCategory = PrintCategory;

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';

export type OrderStatus = 'received' | 'printing' | 'dispatched' | 'delivered';

export type QuantitySlab = {
  qty?: number;
  min_qty?: number;
  discount_pct: number;
};

export type CustomSpec = {
  key: string;
  value: string;
};

export type Profile = {
  id: string;
  email: string | null;
  full_name: string | null;
  phone: string | null;
  role: UserRole;
  created_at: string;
};

export type Product = {
  id: string;
  slug: string;
  name: string;
  category: ProductCategory;
  description: string | null;
  base_unit_price: number;
  canvas_width_px: number;
  canvas_height_px: number;
  preview_image_url: string | null;
  template_png_url?: string | null;
  custom_specs?: CustomSpec[] | null;
  quantity_slabs: QuantitySlab[];
  is_active: boolean;
  created_at: string;
};

export type ProductVariant = {
  id: string;
  product_id: string;
  paper_gsm: string;
  finish: string;
  dimensions: string | null;
  price_modifier: number;
  custom_specs?: CustomSpec[] | null;
  is_available: boolean;
};

export type ProductWithVariants = Product & {
  product_variants: ProductVariant[];
};

export type ShippingAddress = {
  full_name: string;
  phone: string;
  email?: string;
  address_line1: string;
  address_line2?: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
};

export type OrderItem = {
  product_id: string;
  product_slug: string;
  product_name: string;
  variant_id: string;
  variant_label: string;
  paper_gsm: string;
  finish: string;
  dimensions: string | null;
  quantity: number;
  unit_rate: number;
  line_total: number;
  design_file_url: string;
  print_file_url?: string;
  print_pdf_url?: string;
  raw_artwork_url?: string;
  raw_artwork_file_name?: string;
  reference_proof_url?: string;
  reference_proof_file_name?: string;
  design_file_name: string;
  design_source: 'studio' | 'upload';
  preview_thumbnail_url?: string | null;
  manual_prepress_review?: boolean;
  preflight_warnings?: string[];
  canvas_json?: Record<string, unknown> | null;
  exported_pages?: Array<{
    id: string;
    label: string;
    url: string;
    fileName?: string;
    rawArtworkUrl?: string;
    rawArtworkFileName?: string;
    referenceProofUrl?: string;
    referenceProofFileName?: string;
  }>;
  shape_mask?: string | null;
};

export type Order = {
  id: string;
  order_number: string;
  user_id: string | null;
  customer_name: string;
  customer_phone: string;
  shipping_address: ShippingAddress;
  items: OrderItem[];
  canvas_json?: Record<string, unknown> | null;
  subtotal: number;
  gst_amount: number;
  total_amount: number;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  payment_status: PaymentStatus;
  order_status: OrderStatus;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: {
          id: string;
          email?: string | null;
          full_name?: string | null;
          phone?: string | null;
          role?: UserRole;
          created_at?: string;
        };
        Update: {
          id?: string;
          email?: string | null;
          full_name?: string | null;
          phone?: string | null;
          role?: UserRole;
          created_at?: string;
        };
        Relationships: [];
      };
      products: {
        Row: Product;
        Insert: {
          id?: string;
          slug: string;
          name: string;
          category: ProductCategory;
          description?: string | null;
          base_unit_price: number;
          canvas_width_px?: number;
          canvas_height_px?: number;
          preview_image_url?: string | null;
          template_png_url?: string | null;
          custom_specs?: CustomSpec[] | null;
          quantity_slabs?: QuantitySlab[];
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          name?: string;
          category?: ProductCategory;
          description?: string | null;
          base_unit_price?: number;
          canvas_width_px?: number;
          canvas_height_px?: number;
          preview_image_url?: string | null;
          template_png_url?: string | null;
          custom_specs?: CustomSpec[] | null;
          quantity_slabs?: QuantitySlab[];
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      product_variants: {
        Row: ProductVariant;
        Insert: {
          id?: string;
          product_id: string;
          paper_gsm: string;
          finish: string;
          dimensions?: string | null;
          price_modifier?: number;
          custom_specs?: CustomSpec[] | null;
          is_available?: boolean;
        };
        Update: {
          id?: string;
          product_id?: string;
          paper_gsm?: string;
          finish?: string;
          dimensions?: string | null;
          price_modifier?: number;
          custom_specs?: CustomSpec[] | null;
          is_available?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: 'product_variants_product_id_fkey';
            columns: ['product_id'];
            isOneToOne: false;
            referencedRelation: 'products';
            referencedColumns: ['id'];
          }
        ];
      };
      orders: {
        Row: Order;
        Insert: {
          id?: string;
          order_number: string;
          user_id?: string | null;
          customer_name: string;
          customer_phone: string;
          shipping_address: ShippingAddress;
          items: OrderItem[];
          canvas_json?: Record<string, unknown> | null;
          subtotal: number;
          gst_amount: number;
          total_amount: number;
          razorpay_order_id?: string | null;
          razorpay_payment_id?: string | null;
          payment_status?: PaymentStatus;
          order_status?: OrderStatus;
          created_at?: string;
        };
        Update: {
          id?: string;
          order_number?: string;
          user_id?: string | null;
          customer_name?: string;
          customer_phone?: string;
          shipping_address?: ShippingAddress;
          items?: OrderItem[];
          canvas_json?: Record<string, unknown> | null;
          subtotal?: number;
          gst_amount?: number;
          total_amount?: number;
          razorpay_order_id?: string | null;
          razorpay_payment_id?: string | null;
          payment_status?: PaymentStatus;
          order_status?: OrderStatus;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
