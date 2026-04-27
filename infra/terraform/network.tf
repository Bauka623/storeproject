resource "yandex_vpc_network" "shop_network" {
  name = "shop-network"
}

resource "yandex_vpc_subnet" "shop_subnet" {
  name           = "shop-subnet"
  zone           = var.region
  network_id     = yandex_vpc_network.shop_network.id
  v4_cidr_blocks = ["10.0.1.0/24"]
}
