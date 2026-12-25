import type { Role } from '../../domain/entities';

/** Demo account definition. */
export interface SeedUser {
  /** Fixed so access tokens stay valid after the demo data is reloaded. */
  id: string;
  email: string;
  password: string;
  fullName: string;
  role: Role;
}

/** Demo product definition. */
export interface SeedProduct {
  sku: string;
  name: string;
  category: string;
  unitPrice: number;
  minStockThreshold: number;
  /** Units received in the opening purchase order. */
  openingStock: number;
  /** When true the product is driven to or below its threshold to showcase alerts. */
  forceLowStock?: boolean;
  description?: string;
}

/** Demo customer definition. */
export interface SeedCustomer {
  name: string;
  email: string;
  taxId: string;
  phone: string;
  address: string;
}

/** Demo credentials documented in the README. */
export const SEED_USERS: SeedUser[] = [
  {
    id: '6f0c2b1e-3d54-4a8e-9b1a-1c7d5e2f0a01',
    email: 'admin@nexus-erp.dev',
    password: 'Admin123!',
    fullName: 'Alex Morgan',
    role: 'ADMIN',
  },
  {
    id: '6f0c2b1e-3d54-4a8e-9b1a-1c7d5e2f0a02',
    email: 'warehouse@nexus-erp.dev',
    password: 'Warehouse123!',
    fullName: 'Jordan Reyes',
    role: 'WAREHOUSE_MANAGER',
  },
  {
    id: '6f0c2b1e-3d54-4a8e-9b1a-1c7d5e2f0a03',
    email: 'sales@nexus-erp.dev',
    password: 'Sales123!',
    fullName: 'Taylor Kim',
    role: 'SALES',
  },
  {
    id: '6f0c2b1e-3d54-4a8e-9b1a-1c7d5e2f0a04',
    email: 'sales2@nexus-erp.dev',
    password: 'Sales123!',
    fullName: 'Riley Chen',
    role: 'SALES',
  },
];

export const SEED_CATEGORIES: { name: string; description: string }[] = [
  { name: 'Laptops', description: 'Business and creator notebooks' },
  { name: 'Smartphones', description: 'Unlocked flagship and mid-range phones' },
  { name: 'Monitors', description: 'Office, gaming and color-accurate displays' },
  { name: 'Peripherals', description: 'Keyboards, mice and webcams' },
  { name: 'Networking', description: 'Routers, switches and wireless access points' },
  { name: 'Storage', description: 'Internal SSDs, NAS drives and portable storage' },
  { name: 'Audio', description: 'Headphones, earbuds and portable speakers' },
  { name: 'Components', description: 'GPUs, CPUs, memory and power supplies' },
];

export const SEED_PRODUCTS: SeedProduct[] = [
  // Laptops
  {
    sku: 'LAP-APL-MBA13-M3',
    name: 'Apple MacBook Air 13" M3 16GB/512GB',
    category: 'Laptops',
    unitPrice: 1299.0,
    minStockThreshold: 5,
    openingStock: 24,
  },
  {
    sku: 'LAP-DEL-XPS14-U7',
    name: 'Dell XPS 14 Core Ultra 7 16GB/512GB',
    category: 'Laptops',
    unitPrice: 1499.0,
    minStockThreshold: 4,
    openingStock: 15,
  },
  {
    sku: 'LAP-LEN-T14G5-R7',
    name: 'Lenovo ThinkPad T14 Gen 5 Ryzen 7 PRO',
    category: 'Laptops',
    unitPrice: 1289.0,
    minStockThreshold: 6,
    openingStock: 20,
  },
  {
    sku: 'LAP-HP-EB840G11',
    name: 'HP EliteBook 840 G11 Core Ultra 5',
    category: 'Laptops',
    unitPrice: 1349.0,
    minStockThreshold: 5,
    openingStock: 8,
    forceLowStock: true,
  },
  // Smartphones
  {
    sku: 'PHN-APL-IP16-128',
    name: 'Apple iPhone 16 128GB',
    category: 'Smartphones',
    unitPrice: 799.0,
    minStockThreshold: 10,
    openingStock: 40,
  },
  {
    sku: 'PHN-SAM-S24-256',
    name: 'Samsung Galaxy S24 256GB',
    category: 'Smartphones',
    unitPrice: 859.99,
    minStockThreshold: 8,
    openingStock: 30,
  },
  {
    sku: 'PHN-GOO-PX9-128',
    name: 'Google Pixel 9 128GB',
    category: 'Smartphones',
    unitPrice: 799.0,
    minStockThreshold: 6,
    openingStock: 9,
    forceLowStock: true,
  },
  {
    sku: 'PHN-MOT-G84-256',
    name: 'Motorola moto g84 5G 256GB',
    category: 'Smartphones',
    unitPrice: 299.99,
    minStockThreshold: 12,
    openingStock: 45,
  },
  // Monitors
  {
    sku: 'MON-DEL-U2724D',
    name: 'Dell UltraSharp U2724D 27" QHD',
    category: 'Monitors',
    unitPrice: 449.99,
    minStockThreshold: 6,
    openingStock: 22,
  },
  {
    sku: 'MON-LG-27GP850',
    name: 'LG UltraGear 27GP850-B 27" 180Hz',
    category: 'Monitors',
    unitPrice: 379.99,
    minStockThreshold: 5,
    openingStock: 18,
  },
  {
    sku: 'MON-SAM-ODG7-32',
    name: 'Samsung Odyssey G7 32" 4K 144Hz',
    category: 'Monitors',
    unitPrice: 699.99,
    minStockThreshold: 3,
    openingStock: 5,
    forceLowStock: true,
  },
  {
    sku: 'MON-BEN-PD2706U',
    name: 'BenQ PD2706U 27" 4K Designer Monitor',
    category: 'Monitors',
    unitPrice: 549.0,
    minStockThreshold: 4,
    openingStock: 12,
  },
  // Peripherals
  {
    sku: 'PER-LOG-MXM3S',
    name: 'Logitech MX Master 3S Wireless Mouse',
    category: 'Peripherals',
    unitPrice: 99.99,
    minStockThreshold: 20,
    openingStock: 80,
  },
  {
    sku: 'PER-LOG-MXKEYS-S',
    name: 'Logitech MX Keys S Wireless Keyboard',
    category: 'Peripherals',
    unitPrice: 109.99,
    minStockThreshold: 15,
    openingStock: 50,
  },
  {
    sku: 'PER-KEY-K8PRO',
    name: 'Keychron K8 Pro Mechanical Keyboard',
    category: 'Peripherals',
    unitPrice: 109.0,
    minStockThreshold: 10,
    openingStock: 14,
    forceLowStock: true,
  },
  {
    sku: 'PER-LOG-C920S',
    name: 'Logitech C920s HD Pro Webcam',
    category: 'Peripherals',
    unitPrice: 69.99,
    minStockThreshold: 15,
    openingStock: 60,
  },
  // Networking
  {
    sku: 'NET-UBI-U6PRO',
    name: 'Ubiquiti UniFi U6 Pro Access Point',
    category: 'Networking',
    unitPrice: 159.0,
    minStockThreshold: 8,
    openingStock: 30,
  },
  {
    sku: 'NET-TPL-AX55',
    name: 'TP-Link Archer AX55 Wi-Fi 6 Router',
    category: 'Networking',
    unitPrice: 129.99,
    minStockThreshold: 10,
    openingStock: 35,
  },
  {
    sku: 'NET-NGR-GS308',
    name: 'NETGEAR GS308 8-Port Gigabit Switch',
    category: 'Networking',
    unitPrice: 24.99,
    minStockThreshold: 25,
    openingStock: 30,
    forceLowStock: true,
  },
  {
    sku: 'NET-UBI-UDMPRO',
    name: 'Ubiquiti UniFi Dream Machine Pro',
    category: 'Networking',
    unitPrice: 379.0,
    minStockThreshold: 3,
    openingStock: 10,
  },
  // Storage
  {
    sku: 'STO-SAM-990P-2T',
    name: 'Samsung 990 PRO 2TB NVMe SSD',
    category: 'Storage',
    unitPrice: 169.99,
    minStockThreshold: 15,
    openingStock: 55,
  },
  {
    sku: 'STO-WD-SN850X-1T',
    name: 'WD_BLACK SN850X 1TB NVMe SSD',
    category: 'Storage',
    unitPrice: 89.99,
    minStockThreshold: 20,
    openingStock: 70,
  },
  {
    sku: 'STO-SEA-IW8T',
    name: 'Seagate IronWolf 8TB NAS Hard Drive',
    category: 'Storage',
    unitPrice: 189.99,
    minStockThreshold: 8,
    openingStock: 25,
  },
  {
    sku: 'STO-SDK-EXP1T',
    name: 'SanDisk Extreme Portable SSD 1TB',
    category: 'Storage',
    unitPrice: 109.99,
    minStockThreshold: 12,
    openingStock: 16,
    forceLowStock: true,
  },
  // Audio
  {
    sku: 'AUD-SNY-WH1000XM5',
    name: 'Sony WH-1000XM5 Wireless Headphones',
    category: 'Audio',
    unitPrice: 399.99,
    minStockThreshold: 8,
    openingStock: 28,
  },
  {
    sku: 'AUD-APL-APP2-USBC',
    name: 'Apple AirPods Pro (2nd gen) USB-C',
    category: 'Audio',
    unitPrice: 249.0,
    minStockThreshold: 15,
    openingStock: 50,
  },
  {
    sku: 'AUD-JBL-FLIP6',
    name: 'JBL Flip 6 Portable Bluetooth Speaker',
    category: 'Audio',
    unitPrice: 129.95,
    minStockThreshold: 10,
    openingStock: 32,
  },
  {
    sku: 'AUD-BOS-QCULT',
    name: 'Bose QuietComfort Ultra Earbuds',
    category: 'Audio',
    unitPrice: 299.0,
    minStockThreshold: 6,
    openingStock: 8,
    forceLowStock: true,
  },
  // Components
  {
    sku: 'CMP-NVD-RTX4070S',
    name: 'NVIDIA GeForce RTX 4070 SUPER 12GB',
    category: 'Components',
    unitPrice: 599.99,
    minStockThreshold: 4,
    openingStock: 14,
  },
  {
    sku: 'CMP-AMD-R7-7800X3D',
    name: 'AMD Ryzen 7 7800X3D Processor',
    category: 'Components',
    unitPrice: 449.0,
    minStockThreshold: 5,
    openingStock: 16,
  },
  {
    sku: 'CMP-COR-VEN32-6000',
    name: 'Corsair Vengeance 32GB DDR5-6000 Kit',
    category: 'Components',
    unitPrice: 109.99,
    minStockThreshold: 12,
    openingStock: 40,
  },
  {
    sku: 'CMP-COR-RM850E',
    name: 'Corsair RM850e 850W ATX 3.0 PSU',
    category: 'Components',
    unitPrice: 119.99,
    minStockThreshold: 6,
    openingStock: 9,
    forceLowStock: true,
  },
];

/** Fictional B2B customers (example.com style domains are reserved for documentation). */
export const SEED_CUSTOMERS: SeedCustomer[] = [
  {
    name: 'Brightline Office Solutions',
    email: 'procurement@brightline-office.example',
    taxId: 'US-84-2219031',
    phone: '+1 512 555 0142',
    address: '1200 Commerce Blvd, Austin, TX 78701',
  },
  {
    name: 'Harborview Medical Group',
    email: 'it-purchasing@harborview-med.example',
    taxId: 'US-91-5530218',
    phone: '+1 206 555 0187',
    address: '88 Waterfront Way, Seattle, WA 98101',
  },
  {
    name: 'Summit Retail Co.',
    email: 'buying@summit-retail.example',
    taxId: 'US-36-7745102',
    phone: '+1 312 555 0119',
    address: '455 Lake Shore Dr, Chicago, IL 60611',
  },
  {
    name: 'Pixelforge Studios',
    email: 'ops@pixelforge.example',
    taxId: 'US-95-3318840',
    phone: '+1 323 555 0164',
    address: '2101 Sunset Ave, Los Angeles, CA 90026',
  },
  {
    name: 'Northwind Logistics',
    email: 'finance@northwind-logistics.example',
    taxId: 'US-13-6620975',
    phone: '+1 646 555 0133',
    address: '17 Harbor Plaza, New York, NY 10004',
  },
  {
    name: 'Cedar & Pine Architects',
    email: 'office@cedarpine.example',
    taxId: 'US-41-2087764',
    phone: '+1 503 555 0158',
    address: '930 NW Everett St, Portland, OR 97209',
  },
];
