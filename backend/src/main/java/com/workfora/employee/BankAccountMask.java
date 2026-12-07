package com.workfora.employee;

public final class BankAccountMask {

    private BankAccountMask() {}

    public static String normalize(String raw) {
        if (raw == null) return "";
        return raw.replaceAll("\\s+", "").toUpperCase();
    }

    public static String mask(String stored) {
        String compact = normalize(stored);
        int length = compact.length();
        if (length <= 4) return "****";
        String tail = compact.substring(length - 4);
        if (length < 12) return "**** " + tail;
        String head = compact.substring(0, 4);
        int groups = (length - 8 + 3) / 4;
        return head + " ****".repeat(groups) + " " + tail;
    }

    public static String last4(String stored) {
        String compact = normalize(stored);
        if (compact.length() < 4) return "****";
        return compact.substring(compact.length() - 4);
    }
}
