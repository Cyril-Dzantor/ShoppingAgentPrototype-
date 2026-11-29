from collections import deque, defaultdict 
import time 

class RateLimiter:
    def __init__(self, max_requests, window_size):
        self.max_requests = max_requests
        self.window_size = window_size
        self.requests = defaultdict(deque)


    def is_allowed(self, key):
        current_time = time.time()
        user_requests = self.requests[key]

        while user_requests and current_time - user_requests[0] >= self.window_size:
            user_requests.popleft() 

        if len(user_requests) < self.max_requests:
            user_requests.append(current_time)
            return True 
        else: 
            return False
            

    # def retry_after(self, key):
    #     user_requests = self.requests[key]
    #     if len(user_requests) < self.max_requests:
    #         return 0.0
    #     current_time = time.time() 
    #     last_request_time = user_requests[0]
    #     wait_time = (self.window_size + last_request_time )  - current_time
    #     return max (0.0, wait_time) 

        def retry_after(self, key):
        current_time = time.time()
        user_requests = self.requests[key]

        while user_requests and current_time - user_requests[0] >= self.window_size:
            user_requests.popleft()

        if len(user_requests) < self.max_requests:
            return 0.0

        oldest_request_time = user_requests[0]
        wait_time = (oldest_request_time + self.window_size) - current_time
        return max(0.0, round(wait_time, 1))



        
        


        






        