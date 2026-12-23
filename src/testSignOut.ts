import { supabase } from '../integrations/supabase/client';

const testSignOut = async () => {
  try {
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error('Sign out error:', error);
    } else {
      console.log('Successfully signed out');
    }
  } catch (error) {
    console.error('Unexpected error during sign out:', error);
  }
};

testSignOut();
