export type ListingCategory = 'item' | 'skill';
export type ExchangeStatus = 'pending' | 'accepted' | 'completed' | 'cancelled';
export type ActionType = 'walk' | 'cycling' | 'recycle' | 'plant' | 'cleanup';
export type TransactionType =
  | 'walk' | 'cycling' | 'recycle' | 'plant' | 'cleanup'
  | 'exchange_sell' | 'exchange_buy' | 'decay' | 'signup_bonus';

export interface Neighborhood {
  id: string;
  name: string;
  city: string;
  description: string | null;
  created_at: string;
}

export interface Profile {
  id: string;
  username: string;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  points_balance: number;
  neighborhood_id: string | null;
  last_decay_at: string;
  created_at: string;
  neighborhood?: Neighborhood;
}

export interface Listing {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  category: ListingCategory;
  points_cost: number;
  image_url: string | null;
  is_available: boolean;
  created_at: string;
  profile?: Profile;
}

export interface Exchange {
  id: string;
  listing_id: string;
  buyer_id: string;
  seller_id: string;
  points_amount: number;
  status: ExchangeStatus;
  created_at: string;
  updated_at: string;
  listing?: Listing;
  buyer?: Profile;
  seller?: Profile;
}

export interface Message {
  id: string;
  exchange_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  sender?: Profile;
}

export interface PointTransaction {
  id: string;
  user_id: string;
  amount: number;
  type: TransactionType;
  description: string | null;
  created_at: string;
}

export interface GreenAction {
  id: string;
  user_id: string;
  action: ActionType;
  value: number;
  points_earned: number;
  created_at: string;
}

export interface NeighborhoodLeaderboardRow {
  id: string;
  name: string;
  city: string;
  member_count: number;
  total_points: number;
}

// Navigation types
export type RootStackParamList = {
  Auth: undefined;
  Main: undefined;
};

export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
};

export type MainTabParamList = {
  Home: undefined;
  Marketplace: undefined;
  AddListing: undefined;
  ChatList: undefined;
  Profile: undefined;
};

export type HomeStackParamList = {
  HomeScreen: undefined;
  Leaderboard: undefined;
};

export type ChatStackParamList = {
  ChatList: undefined;
  Chat: { exchangeId: string; otherUserName: string };
};

export type MarketplaceStackParamList = {
  MarketplaceScreen: undefined;
  ListingDetail: { listingId: string };
};
