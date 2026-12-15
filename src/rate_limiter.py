from collections import deque, defaultdict 
import time 
import threading 

class RateLimiter:
    def __init__(self, max_requests, window_size):
        self.max_requests = max_requests
        self.window_size = window_size
        self.requests = defaultdict(deque)
        self._lock = threading.Lock() 

    def _prune(self,key,current_time):
        user_requests = self.requests[key] 
        while user_requests and current_time - user_requests[0]>=self.window_size:
            user_requests.popleft() 
        return user_requests 


    def is_allowed(self, key):
        with self._lock:
            current_time = time.time()
            user_requests = self._prune(key, current_time)

            if len(user_requests) < self.max_requests:
                user_requests.append(current_time)
                return True
            return False


    def retry_after(self, key):
        with self._lock:
            current_time = time.time()
            user_requests = self._prune(key, current_time)

            if len(user_requests) < self.max_requests:
                return 0.0

            oldest_request_time = user_requests[0]
            wait_time = (oldest_request_time + self.window_size) - current_time
            return max(0.0, round(wait_time, 1))

    def get_usage(self, key):
        with self._lock:
            current_time = time.time()
            user_requests = self._prune(key, current_time)
            return {
                "used": len(user_requests),
                "limit": self.max_requests,
            }



        
        


        






        