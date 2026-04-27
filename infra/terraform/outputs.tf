output "vm_external_ip" {
  description = "External (public) IP address of the shop VM"
  value       = yandex_compute_instance.shop_vm.network_interface[0].nat_ip_address
}

output "vm_internal_ip" {
  description = "Internal IP address of the shop VM"
  value       = yandex_compute_instance.shop_vm.network_interface[0].ip_address
}

output "vm_id" {
  description = "Yandex Cloud instance ID"
  value       = yandex_compute_instance.shop_vm.id
}
