package backend;

import backend.adaptive.*;
import backend.config.*;
import backend.service.EvaluationExperimentService;
import backend.simulation.game.GameSimulationService;
import backend.util.HashUtil;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.core.io.support.ResourcePropertySource;
import backend.simulation.game.NetworkGraph;
import static org.junit.jupiter.api.Assertions.assertEquals;
import java.nio.file.*;
import java.util.*;

class ComparisonTest {
    @Test void lostNodesStayInTheDenominator() {
        var graph = new NetworkGraph();
        assertEquals(0, graph.computeConnectivity());
        graph.addEdge(1, 2);
        graph.addEdge(2, 3);
        graph.disableNode(3);
        assertEquals(1.0 / 3, graph.computeConnectivity(), 0.00001);
        graph.disableNode(2);
        assertEquals(0, graph.computeConnectivity());
        graph.disableNode(1);
        assertEquals(0, graph.computeConnectivity());
    }

    @Test void reproduce() throws Exception {
        var env = new StandardEnvironment();
        env.getPropertySources().addFirst(new ResourcePropertySource("file:src/main/resources/application.properties"));
        var game = Binder.get(env).bind("app.game", GameSimulationProperties.class).get();
        var threat = new ThreatSignalService();
        var props = Binder.get(env).bind("app.adaptive", AdaptiveSecurityProperties.class).get();
        var policy = new AdaptiveModePolicyService(new AdaptiveSecurityService(props, new HashUtil(), null, threat),
                threat, props, Binder.get(env).bind("app.puzzle", PuzzleProperties.class).get());
        var mapper = new ObjectMapper();
        var service = new EvaluationExperimentService(new GameSimulationService(game), policy, null, mapper);

        var rows = new ArrayList<Object>();
        for (double intensity : new double[]{0.2,0.5,0.85}) {
            for (long seed = 20260424; seed < 20260424 + Integer.getInteger("seeds",1); seed++) {
                var modes = service.compare(intensity,30, EvaluationExperimentService.DefenseStrategy.REDUNDANCY,20,35,seed,false);
                assertEquals(4, modes.size());
                String selected = intensity == 0.2 ? "NORMAL" : "SHCS";
                assertEquals(Map.of(selected, 30), modes.get("ADAPTIVE").getEffectiveModes());
                assertEquals(mapper.writeValueAsString(modes.get(selected)), mapper.writeValueAsString(modes.get("ADAPTIVE")));
                rows.add(new TreeMap<>(Map.of("seed",seed,"intensity",intensity,"modes",modes)));
            }
        }
        String output = mapper.writeValueAsString(rows);
        Files.writeString(Path.of("target/comparison.json"), output);
        if (Integer.getInteger("seeds", 1) == 1) {
            assertEquals(mapper.readTree(Path.of("../data/evaluation/paired.json").toFile()), mapper.readTree(output));
        }
    }
}
