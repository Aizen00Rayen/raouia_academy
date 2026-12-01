"""Small security middleware for the API."""


class ApiNoStoreMiddleware:
    """API answers carry personal data (orders, profile, signed media links):
    browsers and shared proxies must never keep a copy. Views that set their
    own Cache-Control (protected media, certificates) keep it."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        if request.path.startswith('/api/') and not response.has_header('Cache-Control'):
            response['Cache-Control'] = 'no-store'
        return response
