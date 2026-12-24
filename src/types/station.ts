export interface GasStation {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  address?: string;
  phone?: string;
  services?: string[];
  fuelTypes?: string[];
  operatingHours?: string;
  rating?: number;
  reviews?: number;
  imageUrl?: string;
  isOpen?: boolean;
  distance?: string;
  administrative_region?: string | null;
  region?: string;
  sub_region?: string;
  fuel_types?: string;
  additional_info?: string;
  distance_meters?: number;
  heading?: number;
  is_opposite_direction?: boolean;
  heading_difference?: number;
  road_bearing_cardinal?: string;
  operation_type?: string | null;
  status?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface SaudiCity {
  id?: number | string;
  nameAr: string;
  nameEn: string;
  administrative_region?: string | null;
  latitude: number;
  longitude: number;
  zoom?: number;
  created_at?: string;
}

