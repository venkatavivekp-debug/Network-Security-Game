package backend.controller;

import backend.adaptive.ThreatSignalService;
import org.junit.jupiter.api.Test;

import java.util.Arrays;

import static org.junit.jupiter.api.Assertions.assertFalse;

class SimulationPressureBridgeTest {
    @Test
    void simulationControllerHasNoLiveThreatDependency() {
        assertFalse(Arrays.stream(SimulationController.class.getDeclaredConstructors())
                .flatMap(c -> Arrays.stream(c.getParameterTypes()))
                .anyMatch(ThreatSignalService.class::equals));
    }
}

