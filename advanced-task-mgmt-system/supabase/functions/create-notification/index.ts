import '@supabase/functions-js/edge-runtime.d.ts';

export default {
    fetch: async (): Promise<Response> => {
        return Response.json(
            {
                error: 'This endpoint is disabled.',
                message: 'Task notifications are now handled by database triggers.',
            },
            { status: 410 },
        );
    },
};
