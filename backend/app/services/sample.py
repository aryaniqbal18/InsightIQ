import random
from datetime import date, timedelta

PRODUCTS = {"Laptop": ("Electronics", 52000), "Headphones": ("Electronics", 2500),
            "Desk": ("Furniture", 7800), "Chair": ("Furniture", 4200),
            "Notebook": ("Stationery", 120)}


def sample_csv() -> bytes:
    """Made-up sales data; the fixed seed gives the same file every time."""
    rng = random.Random(7)
    lines = ["order_id,order_date,region,category,product,quantity,revenue,cost"]
    for number in range(1, 241):
        product = rng.choice(list(PRODUCTS))
        category, price = PRODUCTS[product]
        quantity = rng.randint(1, 5)
        revenue = price * quantity
        day = date(2026, 1, 1) + timedelta(days=(number - 1) * 334 // 239)
        region = rng.choice(["North", "South", "East", "West"])
        cost = round(revenue * rng.uniform(0.6, 0.85))
        lines.append(f"ORD-{number:04},{day},{region},{category},{product},{quantity},{revenue},{cost}")
    return "\n".join(lines).encode()
