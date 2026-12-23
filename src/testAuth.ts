import { supabase } from '../integrations/supabase/client';

const testSignIn = async () => {
  const email = process.env.TEST_EMAIL || 'test@example.com';
  const password = process.env.TEST_PASSWORD || '';

  try {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      console.error('Sign-in error:', error);
    } else {
      console.log('Sign-in successful!');
    }
  } catch (err) {
    console.error('Unexpected error during sign-in:', err);
  }
};

testSignIn();
