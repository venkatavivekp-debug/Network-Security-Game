package backend.util;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Component;

@Component
public class RequestContextUtil {

    public String clientIp(HttpServletRequest request) {
        if (request == null) return null;
        return request.getRemoteAddr();
    }

    public String userAgent(HttpServletRequest request) {
        if (request == null) return null;
        String ua = request.getHeader("User-Agent");
        return ua == null ? null : ua.trim();
    }
}

