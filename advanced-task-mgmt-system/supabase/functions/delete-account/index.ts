import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// Define the headers required to allow the frontend to communicate with this Edge Function.
const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers':
        'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

Deno.serve(async (req: Request) => {
    // Handle CORS preflight requests before processing the actual request.
    if (req.method === 'OPTIONS') {
        return new Response('ok', { headers: corsHeaders });
    }

    // Only allow POST requests to prevent unsupported HTTP methods.
    if (req.method !== 'POST') {
        return new Response(
            JSON.stringify({ error: 'Method not allowed.' }),
            {
                status: 405,
                headers: {
                    ...corsHeaders,
                    'Content-Type': 'application/json'
                }
            }
        );
    }

    try {
        // Retrieve the authorization header to verify the user's login session.
        const authorization = req.headers.get('Authorization');

        // Ensure the request contains a Bearer token before continuing.
        if (!authorization?.startsWith('Bearer ')) {
            return new Response(
                JSON.stringify({ error: 'Unauthorized.' }),
                {
                    status: 401,
                    headers: {
                        ...corsHeaders,
                        'Content-Type': 'application/json'
                    }
                }
            );
        }

        // Extract the access token from the authorization header.
        const token = authorization.replace('Bearer ', '');

        // Retrieve the Supabase credentials from the Edge Function environment.
        const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
        const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
        const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

        // Create a Supabase client to validate the user's access token.
        const supabase = createClient(supabaseUrl, anonKey);

        // Verify the token and retrieve the authenticated user's information.
        const {
            data: { user },
            error: userError
        } = await supabase.auth.getUser(token);

        // Reject the request if the token is invalid or the user cannot be identified.
        if (userError || !user) {
            return new Response(
                JSON.stringify({ error: 'Invalid user session.' }),
                {
                    status: 401,
                    headers: {
                        ...corsHeaders,
                        'Content-Type': 'application/json'
                    }
                }
            );
        }

        // Create an admin client to perform account deletion using elevated permissions.
        const adminClient = createClient(supabaseUrl, serviceRoleKey);

        // Delete the account belonging to the authenticated user instead of accepting a 
        // user ID from the request.
        const { error: deleteError } =
            await adminClient.auth.admin.deleteUser(user.id);

        // Stop processing if Supabase returns an error during account deletion.
        if (deleteError) throw deleteError;

        // Return a success response after the account has been deleted.
        return new Response(
            JSON.stringify({ success: true }),
            {
                status: 200,
                headers: {
                    ...corsHeaders,
                    'Content-Type': 'application/json'
                }
            }
        );
    } catch (error) {
        // Log the error for debugging while keeping internal details out of the frontend response.
        console.error('Account deletion failed:', error);

        // Return a generic error message if account deletion fails.
        return new Response(
            JSON.stringify({ error: 'Unable to delete account.' }),
            {
                status: 500,
                headers: {
                    ...corsHeaders,
                    'Content-Type': 'application/json'
                }
            }
        );
    }
});