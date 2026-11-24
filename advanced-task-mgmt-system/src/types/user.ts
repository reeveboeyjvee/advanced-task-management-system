// Define the full user profile information.
export interface UserProfile {
    id: string;
    name: string;
    email: string;
    theme: 'light' | 'dark';
}

// Define the user information used for task assignments.
export type UserListItem = Pick<UserProfile, 'id' | 'name' | 'email'>;
